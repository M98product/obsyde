// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Contrat de dépôt de Relay (relay.link) sur Robinhood Chain.
interface IRelayDepository {
    function depositNative(address depositor, bytes32 id) external payable;
}

/// @title ObsydSolanaBridge
/// @notice Reçoit les dons destinés aux associations qui reçoivent sur Solana, puis les envoie
/// en USDC sur leur adresse Solana via Relay.
///
/// Fonctionnement :
///  1. Le launchpad appelle bridgeToSolana() : l'ETH est mis de côté pour l'adresse Solana de l'association.
///  2. Le keeper (tâche automatique du site) demande un devis à Relay pour cette adresse Solana,
///     vérifie le devis, puis appelle execute() avec l'identifiant de dépôt fourni par Relay.
///  3. Relay livre les USDC sur l'adresse Solana en quelques secondes. Chaque envoi est public
///     (event Bridged + statut consultable sur relay.link).
///  Si Relay ne peut pas livrer, il rembourse l'ETH à ce contrat ; le propriétaire peut alors
///  le remettre en file pour la même association (creditRefund).
contract ObsydSolanaBridge {
    uint256 public constant TIMELOCK = 2 days;
    /// @notice Remboursement du gas du keeper, pris sur les dons : jamais plus de 1 % de l'envoi
    /// ni plus de 0,0005 ETH par envoi.
    uint256 public constant MAX_GAS_REFUND = 0.0005 ether;
    uint256 public constant MAX_GAS_REFUND_BPS = 100;

    address public immutable launchpad;
    address public owner;
    address public operator; // keeper autorisé à lancer les envois
    address public depository; // contrat de dépôt Relay
    address public pendingDepository;
    uint64 public pendingDepositoryEta;

    mapping(bytes32 => uint256) public owed; // ETH en attente par adresse Solana
    uint256 public totalOwed;
    uint256 public totalBridged;
    uint256 public totalGasRefunded;
    uint256 private _lock = 1;

    event Queued(bytes32 indexed recipient, uint256 amount);
    event Bridged(bytes32 indexed recipient, uint256 amount, bytes32 relayId, uint256 gasRefund);
    event RefundCredited(bytes32 indexed recipient, uint256 amount);
    event OperatorSet(address operator);
    event DepositoryProposed(address depository, uint64 eta);
    event DepositorySet(address depository);

    error NotAllowed();
    error BadParams();
    error Reentrancy();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotAllowed();
        _;
    }

    modifier nonReentrant() {
        if (_lock != 1) revert Reentrancy();
        _lock = 2;
        _;
        _lock = 1;
    }

    constructor(address launchpad_, address depository_, address operator_) {
        if (launchpad_ == address(0) || depository_ == address(0)) revert BadParams();
        launchpad = launchpad_;
        depository = depository_;
        owner = msg.sender;
        operator = operator_ == address(0) ? msg.sender : operator_;
    }

    /// @notice Remboursements de Relay (si un envoi n'a pas pu être livré).
    receive() external payable {}

    /// @notice Appelé par le launchpad avec les dons d'une association.
    function bridgeToSolana(bytes32 recipient) external payable {
        if (msg.sender != launchpad) revert NotAllowed();
        if (recipient == bytes32(0) || msg.value == 0) revert BadParams();
        owed[recipient] += msg.value;
        totalOwed += msg.value;
        emit Queued(recipient, msg.value);
    }

    /// @notice Envoie `amount` ETH de l'association `recipient` via Relay.
    /// `relayId` est l'identifiant de dépôt du devis Relay demandé pour ce montant (amount - gasRefund).
    /// `gasRefund` rembourse le gas payé par le keeper, pris sur les dons (plafonné).
    function execute(bytes32 recipient, uint256 amount, bytes32 relayId, uint256 gasRefund) external nonReentrant {
        if (msg.sender != operator && msg.sender != owner) revert NotAllowed();
        if (amount == 0 || amount > owed[recipient] || relayId == bytes32(0)) revert BadParams();
        if (gasRefund > MAX_GAS_REFUND || gasRefund * 10_000 > amount * MAX_GAS_REFUND_BPS) revert BadParams();
        owed[recipient] -= amount;
        totalOwed -= amount;
        uint256 sent = amount - gasRefund;
        totalBridged += sent;
        totalGasRefunded += gasRefund;
        IRelayDepository(depository).depositNative{value: sent}(address(this), relayId);
        if (gasRefund > 0) {
            (bool ok,) = payable(msg.sender).call{value: gasRefund}("");
            if (!ok) revert BadParams();
        }
        emit Bridged(recipient, sent, relayId, gasRefund);
    }

    /// @notice Remet en file un remboursement de Relay pour une association.
    function creditRefund(bytes32 recipient, uint256 amount) external onlyOwner {
        if (recipient == bytes32(0) || amount == 0) revert BadParams();
        if (address(this).balance < totalOwed + amount) revert BadParams();
        owed[recipient] += amount;
        totalOwed += amount;
        emit RefundCredited(recipient, amount);
    }

    function setOperator(address o) external onlyOwner {
        if (o == address(0)) revert BadParams();
        operator = o;
        emit OperatorSet(o);
    }

    function proposeDepository(address d) external onlyOwner {
        if (d == address(0)) revert BadParams();
        pendingDepository = d;
        pendingDepositoryEta = uint64(block.timestamp + TIMELOCK);
        emit DepositoryProposed(d, pendingDepositoryEta);
    }

    function applyDepository() external {
        if (pendingDepositoryEta == 0 || block.timestamp < pendingDepositoryEta) revert NotAllowed();
        depository = pendingDepository;
        pendingDepository = address(0);
        pendingDepositoryEta = 0;
        emit DepositorySet(depository);
    }

    function transferOwnership(address n) external onlyOwner {
        if (n == address(0)) revert BadParams();
        owner = n;
    }
}
