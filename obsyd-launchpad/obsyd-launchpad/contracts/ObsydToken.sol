// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title ObsydToken
/// @notice Token créé par le launchpad Obsyd. Toute la supply est mintée au launchpad.
/// Avant la migration vers Uniswap, les transferts entre utilisateurs sont bloqués
/// (seuls les achats / ventes via le launchpad sont possibles). Cela empêche
/// toute manipulation de la future paire Uniswap avant la migration.
contract ObsydToken is ERC20 {
    uint256 public constant TOTAL_SUPPLY = 1_000_000_000 ether;

    address public immutable launchpad;
    bool public launched;

    error OnlyLaunchpad();
    error TransfersLocked();

    constructor(string memory name_, string memory symbol_) ERC20(name_, symbol_) {
        launchpad = msg.sender;
        _mint(msg.sender, TOTAL_SUPPLY);
    }

    modifier onlyLaunchpad() {
        if (msg.sender != launchpad) revert OnlyLaunchpad();
        _;
    }

    /// @notice Appelé par le launchpad lors de la migration : les transferts deviennent libres.
    function setLaunched() external onlyLaunchpad {
        launched = true;
    }

    /// @notice Le launchpad récupère les tokens d'un vendeur (évite une transaction approve).
    /// Seul le launchpad peut l'appeler, et uniquement pour l'adresse qui vend.
    function pullForSale(address from, uint256 amount) external onlyLaunchpad {
        _transfer(from, launchpad, amount);
    }

    function _update(address from, address to, uint256 value) internal override {
        if (!launched && from != address(0) && from != launchpad && to != launchpad) {
            revert TransfersLocked();
        }
        super._update(from, to, value);
    }
}
