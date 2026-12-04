// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ObsydToken} from "./ObsydToken.sol";

interface IUniswapV2Router02 {
    function factory() external view returns (address);
    function WETH() external view returns (address);
}

interface IUniswapV2Factory {
    function getPair(address a, address b) external view returns (address);
    function createPair(address a, address b) external returns (address);
}

interface IUniswapV2Pair {
    function mint(address to) external returns (uint256);
}

interface IWETH {
    function deposit() external payable;
    function transfer(address to, uint256 value) external returns (bool);
}

/// @title ObsydLaunchpad
/// @notice Launchpad caritatif sur Robinhood Chain.
/// Chaque achat / vente paie 1 % de frais : 50 % vont directement au wallet de
/// l'association choisie par le créateur du coin, 50 % à la plateforme.
/// Les coins se négocient sur une bonding curve (produit constant avec réserves
/// virtuelles). Quand la curve est remplie, la liquidité migre sur Uniswap V2
/// et les LP tokens sont brûlés.
contract ObsydLaunchpad {
    // ---------------------------------------------------------------- constantes
    uint256 public constant FEE_BPS = 100; // 1 % par trade
    uint256 public constant BPS = 10_000;
    uint256 public constant CURVE_SUPPLY = 793_100_000 ether; // vendus sur la curve
    uint256 public constant LP_SUPPLY = 200_000_000 ether; // déposés sur Uniswap
    uint256 public constant VIRTUAL_TOKENS = 1_073_000_000 ether;
    address public constant DEAD = 0x000000000000000000000000000000000000dEaD;

    // ---------------------------------------------------------------- types
    struct Charity {
        string name;
        string website;
        address wallet;
        bool active;
        uint256 donated; // total reçu (en wei)
    }

    struct Coin {
        address creator;
        uint32 charityId;
        uint64 createdAt;
        bool complete; // curve remplie
        bool migrated; // liquidité sur Uniswap
        uint256 virtualEth;
        uint256 virtualTokens;
        uint256 realEth;
        uint256 realTokens; // tokens restants à vendre sur la curve
        uint256 donated; // total donné par ce coin
        uint256 volume; // volume ETH cumulé
        string image;
        string description;
        address pair;
    }

    // ---------------------------------------------------------------- stockage
    address public owner;
    address public platformWallet;
    uint256 public initialVirtualEth = 1.5 ether; // ~4,25 ETH levés à la fin de la curve
    address public v2Factory;
    address public weth;

    Charity[] internal _charities;
    address[] public allCoins;
    mapping(address => Coin) internal _coins;
    mapping(address => uint256) public pendingPayouts; // si un envoi direct échoue

    uint256 public totalDonated;
    uint256 public totalVolume;
    uint256 private _lock = 1;

    // ---------------------------------------------------------------- events
    event CharityAdded(uint256 indexed id, string name, address wallet);
    event CharityUpdated(uint256 indexed id, string name, string website, address wallet, bool active);
    event CoinCreated(
        address indexed token,
        address indexed creator,
        uint256 indexed charityId,
        string name,
        string symbol,
        string image,
        string description
    );
    event Trade(
        address indexed token,
        address indexed trader,
        bool isBuy,
        uint256 ethAmount,
        uint256 tokenAmount,
        uint256 fee,
        uint256 virtualEth,
        uint256 virtualTokens,
        uint256 timestamp
    );
    event Donation(uint256 indexed charityId, address indexed token, uint256 amount);
    event CurveComplete(address indexed token);
    event Migrated(address indexed token, address pair, uint256 eth, uint256 tokens);
    event PayoutPending(address indexed to, uint256 amount);

    // ---------------------------------------------------------------- erreurs
    error NotOwner();
    error Reentrancy();
    error BadCharity();
    error BadParams();
    error NotTradable();
    error Slippage();
    error NotComplete();
    error DexNotSet();
    error TransferFailed();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier nonReentrant() {
        if (_lock != 1) revert Reentrancy();
        _lock = 2;
        _;
        _lock = 1;
    }

    constructor(address platformWallet_, address router_) {
        owner = msg.sender;
        platformWallet = platformWallet_ == address(0) ? msg.sender : platformWallet_;
        if (router_ != address(0)) _setRouter(router_);
    }

    receive() external payable {}

    // ================================================================ admin
    function addCharity(string calldata name, string calldata website, address wallet) external onlyOwner {
        if (wallet == address(0) || bytes(name).length == 0) revert BadParams();
        _charities.push(Charity(name, website, wallet, true, 0));
        emit CharityAdded(_charities.length - 1, name, wallet);
    }

    function updateCharity(uint256 id, string calldata name, string calldata website, address wallet, bool active)
        external
        onlyOwner
    {
        if (id >= _charities.length || wallet == address(0)) revert BadParams();
        Charity storage c = _charities[id];
        c.name = name;
        c.website = website;
        c.wallet = wallet;
        c.active = active;
        emit CharityUpdated(id, name, website, wallet, active);
    }

    function setPlatformWallet(address w) external onlyOwner {
        if (w == address(0)) revert BadParams();
        platformWallet = w;
    }

    /// @notice Ne s'applique qu'aux nouveaux coins.
    function setInitialVirtualEth(uint256 v) external onlyOwner {
        if (v < 0.01 ether || v > 1000 ether) revert BadParams();
        initialVirtualEth = v;
    }

    function setRouter(address router) external onlyOwner {
        _setRouter(router);
    }

    function _setRouter(address router) internal {
        v2Factory = IUniswapV2Router02(router).factory();
        weth = IUniswapV2Router02(router).WETH();
    }

    function transferOwnership(address n) external onlyOwner {
        if (n == address(0)) revert BadParams();
        owner = n;
    }

    // ================================================================ création
    function createCoin(
        string calldata name,
        string calldata symbol,
        string calldata image,
        string calldata description,
        uint256 charityId,
        uint256 minTokensOut
    ) external payable nonReentrant returns (address token) {
        if (charityId >= _charities.length || !_charities[charityId].active) revert BadCharity();
        if (bytes(name).length == 0 || bytes(name).length > 32) revert BadParams();
        if (bytes(symbol).length == 0 || bytes(symbol).length > 12) revert BadParams();
        if (bytes(image).length > 300 || bytes(description).length > 500) revert BadParams();

        token = address(new ObsydToken(name, symbol));
        Coin storage c = _coins[token];
        c.creator = msg.sender;
        c.charityId = uint32(charityId);
        c.createdAt = uint64(block.timestamp);
        c.virtualEth = initialVirtualEth;
        c.virtualTokens = VIRTUAL_TOKENS;
        c.realTokens = CURVE_SUPPLY;
        c.image = image;
        c.description = description;
        allCoins.push(token);

        emit CoinCreated(token, msg.sender, charityId, name, symbol, image, description);

        if (msg.value > 0) {
            _buy(token, msg.value, minTokensOut);
        }
    }

    // ================================================================ trading
    function buy(address token, uint256 minTokensOut) external payable nonReentrant {
        if (msg.value == 0) revert BadParams();
        _buy(token, msg.value, minTokensOut);
    }

    function _buy(address token, uint256 value, uint256 minTokensOut) internal {
        Coin storage c = _coins[token];
        if (c.creator == address(0) || c.complete) revert NotTradable();

        uint256 k = c.virtualEth * c.virtualTokens;
        uint256 fee = (value * FEE_BPS) / BPS;
        uint256 ethIn = value - fee;
        uint256 newVT = _ceilDiv(k, c.virtualEth + ethIn);
        uint256 tokensOut = c.virtualTokens - newVT;
        uint256 refund;

        if (tokensOut >= c.realTokens) {
            // dernier achat : on prend juste ce qu'il faut pour vider la curve
            tokensOut = c.realTokens;
            newVT = c.virtualTokens - tokensOut;
            uint256 newVE = _ceilDiv(k, newVT);
            ethIn = newVE - c.virtualEth;
            fee = (ethIn * FEE_BPS) / BPS;
            if (ethIn + fee > value) revert Slippage();
            refund = value - ethIn - fee;
        }
        if (tokensOut == 0 || tokensOut < minTokensOut) revert Slippage();

        c.virtualEth += ethIn;
        c.virtualTokens = newVT;
        c.realEth += ethIn;
        c.realTokens -= tokensOut;
        c.volume += ethIn;
        totalVolume += ethIn;

        ObsydToken(token).transfer(msg.sender, tokensOut);
        _distributeFee(token, c, fee);

        emit Trade(token, msg.sender, true, ethIn, tokensOut, fee, c.virtualEth, c.virtualTokens, block.timestamp);

        if (c.realTokens == 0) {
            c.complete = true;
            emit CurveComplete(token);
            // la migration vers Uniswap se fait ensuite via migrate(), appelable par tout le monde
        }

        if (refund > 0) _send(msg.sender, refund, false);
    }

    function sell(address token, uint256 amount, uint256 minEthOut) external nonReentrant {
        Coin storage c = _coins[token];
        if (c.creator == address(0) || c.complete) revert NotTradable();
        if (amount == 0) revert BadParams();

        uint256 k = c.virtualEth * c.virtualTokens;
        uint256 newVE = _ceilDiv(k, c.virtualTokens + amount);
        uint256 ethOut = c.virtualEth - newVE;
        if (ethOut > c.realEth) ethOut = c.realEth;
        uint256 fee = (ethOut * FEE_BPS) / BPS;
        uint256 userOut = ethOut - fee;
        if (userOut == 0 || userOut < minEthOut) revert Slippage();

        ObsydToken(token).pullForSale(msg.sender, amount);

        c.virtualEth = newVE;
        c.virtualTokens += amount;
        c.realEth -= ethOut;
        c.realTokens += amount;
        c.volume += ethOut;
        totalVolume += ethOut;

        _distributeFee(token, c, fee);
        emit Trade(token, msg.sender, false, ethOut, amount, fee, c.virtualEth, c.virtualTokens, block.timestamp);

        _send(msg.sender, userOut, true);
    }

    // ================================================================ migration
    /// @notice Migre un coin dont la curve est remplie vers Uniswap V2. Appelable par tout le monde.
    function migrate(address token) external nonReentrant {
        _migrate(token);
    }

    function _migrate(address token) internal {
        Coin storage c = _coins[token];
        if (!c.complete) revert NotComplete();
        if (c.migrated) revert NotTradable();
        if (v2Factory == address(0)) revert DexNotSet();

        c.migrated = true;
        uint256 ethAmount = c.realEth;
        c.realEth = 0;

        address pair = IUniswapV2Factory(v2Factory).getPair(token, weth);
        if (pair == address(0)) pair = IUniswapV2Factory(v2Factory).createPair(token, weth);
        c.pair = pair;

        ObsydToken(token).setLaunched();

        // on dépose directement dans la paire puis on mint les LP vers l'adresse morte
        IWETH(weth).deposit{value: ethAmount}();
        if (!IWETH(weth).transfer(pair, ethAmount)) revert TransferFailed();
        ObsydToken(token).transfer(pair, LP_SUPPLY);
        IUniswapV2Pair(pair).mint(DEAD);

        // les tokens restants (non vendus, non déposés) sont brûlés
        uint256 leftover = ObsydToken(token).balanceOf(address(this));
        if (leftover > 0) ObsydToken(token).transfer(DEAD, leftover);

        emit Migrated(token, pair, ethAmount, LP_SUPPLY);
    }

    // ================================================================ frais
    function _distributeFee(address token, Coin storage c, uint256 fee) internal {
        if (fee == 0) return;
        uint256 toCharity = fee / 2;
        uint256 toPlatform = fee - toCharity;

        Charity storage ch = _charities[c.charityId];
        ch.donated += toCharity;
        c.donated += toCharity;
        totalDonated += toCharity;
        emit Donation(c.charityId, token, toCharity);

        _send(ch.wallet, toCharity, false);
        _send(platformWallet, toPlatform, false);
    }

    /// @dev Envoi direct. Si le destinataire refuse l'ETH, le montant est mis de côté
    /// (sauf pour un vendeur, dont la transaction doit réussir entièrement).
    function _send(address to, uint256 amount, bool strict) internal {
        if (amount == 0) return;
        (bool ok,) = payable(to).call{value: amount, gas: strict ? gasleft() : 60_000}("");
        if (!ok) {
            if (strict) revert TransferFailed();
            pendingPayouts[to] += amount;
            emit PayoutPending(to, amount);
        }
    }

    function withdrawPending() external nonReentrant {
        uint256 a = pendingPayouts[msg.sender];
        if (a == 0) revert BadParams();
        pendingPayouts[msg.sender] = 0;
        (bool ok,) = payable(msg.sender).call{value: a}("");
        if (!ok) revert TransferFailed();
    }

    // ================================================================ lecture
    function charitiesCount() external view returns (uint256) {
        return _charities.length;
    }

    function getCharity(uint256 id) external view returns (Charity memory) {
        return _charities[id];
    }

    function getCharities() external view returns (Charity[] memory) {
        return _charities;
    }

    function coinsCount() external view returns (uint256) {
        return allCoins.length;
    }

    function getCoin(address token) external view returns (Coin memory) {
        return _coins[token];
    }

    /// @notice Les `count` derniers coins (les plus récents en premier).
    function getLatestCoins(uint256 offset, uint256 count)
        external
        view
        returns (address[] memory tokens, Coin[] memory coins)
    {
        uint256 n = allCoins.length;
        if (offset >= n) return (new address[](0), new Coin[](0));
        uint256 m = n - offset < count ? n - offset : count;
        tokens = new address[](m);
        coins = new Coin[](m);
        for (uint256 i = 0; i < m; i++) {
            address t = allCoins[n - 1 - offset - i];
            tokens[i] = t;
            coins[i] = _coins[t];
        }
    }

    function quoteBuy(address token, uint256 value) external view returns (uint256 tokensOut, uint256 fee) {
        Coin storage c = _coins[token];
        uint256 k = c.virtualEth * c.virtualTokens;
        fee = (value * FEE_BPS) / BPS;
        uint256 ethIn = value - fee;
        tokensOut = c.virtualTokens - _ceilDiv(k, c.virtualEth + ethIn);
        if (tokensOut > c.realTokens) tokensOut = c.realTokens;
    }

    function quoteSell(address token, uint256 amount) external view returns (uint256 ethOut, uint256 fee) {
        Coin storage c = _coins[token];
        uint256 k = c.virtualEth * c.virtualTokens;
        uint256 gross = c.virtualEth - _ceilDiv(k, c.virtualTokens + amount);
        if (gross > c.realEth) gross = c.realEth;
        fee = (gross * FEE_BPS) / BPS;
        ethOut = gross - fee;
    }

    function _ceilDiv(uint256 a, uint256 b) internal pure returns (uint256) {
        return a == 0 ? 0 : (a - 1) / b + 1;
    }
}
