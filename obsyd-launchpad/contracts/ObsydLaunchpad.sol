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
/// - Le créateur choisit les frais de son coin (entre 0,5 % et 2 % par trade).
/// - Sur ces frais, une part (par défaut 50 %) part directement dans le wallet de
///   l'association choisie par le créateur.
/// - Une part optionnelle va à la plateforme (par défaut 0 %).
/// - Le reste revient au créateur (creator rewards, à réclamer avec claimRewards()).
/// Les coins se négocient sur une bonding curve (produit constant avec réserves
/// virtuelles). Quand la curve est remplie, la liquidité migre sur Uniswap V2
/// et les LP tokens sont brûlés.
contract ObsydLaunchpad {
    // ---------------------------------------------------------------- constantes
    uint256 public constant BPS = 10_000;
    uint256 public constant MIN_FEE_BPS = 50; // 0,5 %
    uint256 public constant MAX_FEE_BPS = 200; // 2 %
    uint256 public constant MIN_CHARITY_SHARE = 3_000; // au moins 30 % des frais à l'association
    uint256 public constant MAX_PLATFORM_SHARE = 3_000; // au plus 30 % des frais à la plateforme
    uint256 public constant CURVE_SUPPLY = 793_100_000 ether;
    uint256 public constant LP_SUPPLY = 200_000_000 ether;
    uint256 public constant VIRTUAL_TOKENS = 1_073_000_000 ether;
    address public constant DEAD = 0x000000000000000000000000000000000000dEaD;

    // ---------------------------------------------------------------- types
    struct Charity {
        string name;
        string website;
        address wallet;
        bool active;
        uint256 donated;
    }

    struct Coin {
        address creator;
        uint32 charityId;
        uint16 feeBps; // frais choisis par le créateur
        uint16 charityShare; // part des frais pour l'association (figée à la création)
        uint16 platformShare; // part des frais pour la plateforme (figée à la création)
        uint64 createdAt;
        bool complete;
        bool migrated;
        uint256 virtualEth;
        uint256 virtualTokens;
        uint256 realEth;
        uint256 realTokens;
        uint256 donated;
        uint256 creatorEarned;
        uint256 volume;
        uint32 trades;
        address pair;
    }

    struct Meta {
        string image;
        string description;
        string twitter;
        string telegram;
        string website;
    }

    struct CreateParams {
        string name;
        string symbol;
        string image;
        string description;
        string twitter;
        string telegram;
        string website;
        uint256 charityId;
        uint256 feeBps;
        uint256 minTokensOut;
    }

    // ---------------------------------------------------------------- stockage
    address public owner;
    address public platformWallet;
    uint256 public initialVirtualEth = 1.5 ether;
    uint256 public charityShare = 5_000; // 50 % des frais → association
    uint256 public platformShare = 0; // 0 % des frais → plateforme
    address public v2Factory;
    address public weth;

    Charity[] internal _charities;
    address[] public allCoins;
    mapping(address => Coin) internal _coins;
    mapping(address => Meta) internal _metas;
    mapping(address => address[]) internal _coinsByCreator;

    mapping(address => uint256) public creatorRewards; // à réclamer
    mapping(address => uint256) public creatorRewardsClaimed;
    mapping(address => uint256) public pendingPayouts;

    uint256 public totalDonated;
    uint256 public totalVolume;
    uint256 public totalCreatorRewards;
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
        uint256 feeBps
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
    event RewardsClaimed(address indexed creator, uint256 amount);
    event CurveComplete(address indexed token);
    event Migrated(address indexed token, address pair, uint256 eth, uint256 tokens);
    event PayoutPending(address indexed to, uint256 amount);
    event SharesUpdated(uint256 charityShare, uint256 platformShare);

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

    /// @notice Parts des frais pour les NOUVEAUX coins (les coins existants gardent leurs parts).
    function setShares(uint256 charityShare_, uint256 platformShare_) external onlyOwner {
        if (charityShare_ < MIN_CHARITY_SHARE || platformShare_ > MAX_PLATFORM_SHARE) revert BadParams();
        if (charityShare_ + platformShare_ > BPS) revert BadParams();
        charityShare = charityShare_;
        platformShare = platformShare_;
        emit SharesUpdated(charityShare_, platformShare_);
    }

    function setPlatformWallet(address w) external onlyOwner {
        if (w == address(0)) revert BadParams();
        platformWallet = w;
    }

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
    function createCoin(CreateParams calldata p) external payable nonReentrant returns (address token) {
        if (p.charityId >= _charities.length || !_charities[p.charityId].active) revert BadCharity();
        if (bytes(p.name).length == 0 || bytes(p.name).length > 64) revert BadParams();
        if (bytes(p.symbol).length == 0 || bytes(p.symbol).length > 16) revert BadParams();
        if (bytes(p.image).length == 0 || bytes(p.image).length > 300) revert BadParams();
        if (bytes(p.description).length > 600) revert BadParams();
        if (bytes(p.twitter).length > 120 || bytes(p.telegram).length > 120 || bytes(p.website).length > 120) {
            revert BadParams();
        }
        if (p.feeBps < MIN_FEE_BPS || p.feeBps > MAX_FEE_BPS) revert BadParams();

        token = address(new ObsydToken(p.name, p.symbol));
        Coin storage c = _coins[token];
        c.creator = msg.sender;
        c.charityId = uint32(p.charityId);
        c.feeBps = uint16(p.feeBps);
        c.charityShare = uint16(charityShare);
        c.platformShare = uint16(platformShare);
        c.createdAt = uint64(block.timestamp);
        c.virtualEth = initialVirtualEth;
        c.virtualTokens = VIRTUAL_TOKENS;
        c.realTokens = CURVE_SUPPLY;
        _metas[token] = Meta(p.image, p.description, p.twitter, p.telegram, p.website);
        allCoins.push(token);
        _coinsByCreator[msg.sender].push(token);

        emit CoinCreated(token, msg.sender, p.charityId, p.name, p.symbol, p.image, p.feeBps);

        if (msg.value > 0) _buy(token, msg.value, p.minTokensOut);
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
        uint256 fee = (value * c.feeBps) / BPS;
        uint256 ethIn = value - fee;
        uint256 newVT = _ceilDiv(k, c.virtualEth + ethIn);
        uint256 tokensOut = c.virtualTokens - newVT;
        uint256 refund;

        if (tokensOut >= c.realTokens) {
            tokensOut = c.realTokens;
            newVT = c.virtualTokens - tokensOut;
            ethIn = _ceilDiv(k, newVT) - c.virtualEth;
            fee = (ethIn * c.feeBps) / BPS;
            if (ethIn + fee > value) revert Slippage();
            refund = value - ethIn - fee;
        }
        if (tokensOut == 0 || tokensOut < minTokensOut) revert Slippage();

        c.virtualEth += ethIn;
        c.virtualTokens = newVT;
        c.realEth += ethIn;
        c.realTokens -= tokensOut;
        c.volume += ethIn;
        c.trades += 1;
        totalVolume += ethIn;

        ObsydToken(token).transfer(msg.sender, tokensOut);
        _distributeFee(token, c, fee);

        emit Trade(token, msg.sender, true, ethIn, tokensOut, fee, c.virtualEth, c.virtualTokens, block.timestamp);

        if (c.realTokens == 0) {
            c.complete = true;
            emit CurveComplete(token);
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
        uint256 fee = (ethOut * c.feeBps) / BPS;
        uint256 userOut = ethOut - fee;
        if (userOut == 0 || userOut < minEthOut) revert Slippage();

        ObsydToken(token).pullForSale(msg.sender, amount);

        c.virtualEth = newVE;
        c.virtualTokens += amount;
        c.realEth -= ethOut;
        c.realTokens += amount;
        c.volume += ethOut;
        c.trades += 1;
        totalVolume += ethOut;

        _distributeFee(token, c, fee);
        emit Trade(token, msg.sender, false, ethOut, amount, fee, c.virtualEth, c.virtualTokens, block.timestamp);

        _send(msg.sender, userOut, true);
    }

    // ================================================================ creator rewards
    function claimRewards() external nonReentrant {
        uint256 a = creatorRewards[msg.sender];
        if (a == 0) revert BadParams();
        creatorRewards[msg.sender] = 0;
        creatorRewardsClaimed[msg.sender] += a;
        (bool ok,) = payable(msg.sender).call{value: a}("");
        if (!ok) revert TransferFailed();
        emit RewardsClaimed(msg.sender, a);
    }

    // ================================================================ migration
    function migrate(address token) external nonReentrant {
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

        IWETH(weth).deposit{value: ethAmount}();
        if (!IWETH(weth).transfer(pair, ethAmount)) revert TransferFailed();
        ObsydToken(token).transfer(pair, LP_SUPPLY);
        IUniswapV2Pair(pair).mint(DEAD);

        uint256 leftover = ObsydToken(token).balanceOf(address(this));
        if (leftover > 0) ObsydToken(token).transfer(DEAD, leftover);

        emit Migrated(token, pair, ethAmount, LP_SUPPLY);
    }

    // ================================================================ frais
    function _distributeFee(address token, Coin storage c, uint256 fee) internal {
        if (fee == 0) return;
        uint256 toCharity = (fee * c.charityShare) / BPS;
        uint256 toPlatform = (fee * c.platformShare) / BPS;
        uint256 toCreator = fee - toCharity - toPlatform;

        Charity storage ch = _charities[c.charityId];
        ch.donated += toCharity;
        c.donated += toCharity;
        totalDonated += toCharity;
        emit Donation(c.charityId, token, toCharity);

        c.creatorEarned += toCreator;
        creatorRewards[c.creator] += toCreator;
        totalCreatorRewards += toCreator;

        _send(ch.wallet, toCharity, false);
        _send(platformWallet, toPlatform, false);
    }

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

    function getCharities() external view returns (Charity[] memory) {
        return _charities;
    }

    function coinsCount() external view returns (uint256) {
        return allCoins.length;
    }

    function getCoin(address token) external view returns (Coin memory coin, Meta memory meta) {
        return (_coins[token], _metas[token]);
    }

    function getCoinsByCreator(address creator) external view returns (address[] memory) {
        return _coinsByCreator[creator];
    }

    function getLatestCoins(uint256 offset, uint256 count)
        external
        view
        returns (address[] memory tokens, Coin[] memory coins, Meta[] memory metas)
    {
        uint256 n = allCoins.length;
        if (offset >= n) return (new address[](0), new Coin[](0), new Meta[](0));
        uint256 m = n - offset < count ? n - offset : count;
        tokens = new address[](m);
        coins = new Coin[](m);
        metas = new Meta[](m);
        for (uint256 i = 0; i < m; i++) {
            address t = allCoins[n - 1 - offset - i];
            tokens[i] = t;
            coins[i] = _coins[t];
            metas[i] = _metas[t];
        }
    }

    function quoteBuy(address token, uint256 value) external view returns (uint256 tokensOut, uint256 fee) {
        Coin storage c = _coins[token];
        uint256 k = c.virtualEth * c.virtualTokens;
        fee = (value * c.feeBps) / BPS;
        tokensOut = c.virtualTokens - _ceilDiv(k, c.virtualEth + value - fee);
        if (tokensOut > c.realTokens) tokensOut = c.realTokens;
    }

    function quoteSell(address token, uint256 amount) external view returns (uint256 ethOut, uint256 fee) {
        Coin storage c = _coins[token];
        uint256 k = c.virtualEth * c.virtualTokens;
        uint256 gross = c.virtualEth - _ceilDiv(k, c.virtualTokens + amount);
        if (gross > c.realEth) gross = c.realEth;
        fee = (gross * c.feeBps) / BPS;
        ethOut = gross - fee;
    }

    function _ceilDiv(uint256 a, uint256 b) internal pure returns (uint256) {
        return a == 0 ? 0 : (a - 1) / b + 1;
    }
}
