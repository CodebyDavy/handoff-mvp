// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
/// @notice Permissionless timestamp registry. Accepts exactly 32 bytes as raw calldata.
/// The digest itself is the storage slot; the value is the first anchor's block timestamp.
/// No personal data, record identifiers, or assertions about a customer's identity belong here.
contract HandOffAnchor {
    event Anchored(bytes32 indexed fingerprint, address indexed submitter, uint256 timestamp);
    fallback() external {
        require(msg.data.length == 32, "Expected 32-byte fingerprint");
        bytes32 fingerprint;
        assembly { fingerprint := calldataload(0) }
        require(fingerprint != bytes32(0), "Empty fingerprint");
        uint256 existing;
        assembly { existing := sload(fingerprint) }
        require(existing == 0, "Already anchored");
        uint256 anchoredAt = block.timestamp;
        assembly { sstore(fingerprint, anchoredAt) }
        emit Anchored(fingerprint, msg.sender, anchoredAt);
    }
}
