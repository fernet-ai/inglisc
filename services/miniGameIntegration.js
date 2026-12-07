/**
 * Integration utilities for mini-game feature
 * Provides helper functions to integrate mini-game into game flow
 */

import { api } from './LobbyService';

/**
 * Report mini-game win to backend
 * @param {Object} session - Current game session
 * @returns {Promise} API response with updated snapshot
 */
export async function reportMiniGameWin(session) {
  if (!session) return null;
  try {
    return await api.action(session, 'mini-game-win', {});
  } catch (error) {
    console.error('Error reporting mini-game win:', error);
    throw error;
  }
}

/**
 * Activate hint power-up in current round
 * @param {Object} session - Current game session
 * @returns {Promise} API response with updated snapshot
 */
export async function activateHint(session) {
  if (!session) return null;
  try {
    return await api.action(session, 'use-hint', {});
  } catch (error) {
    console.error('Error activating hint:', error);
    throw error;
  }
}

/**
 * Check if player should see mini-game
 * @param {Object} snapshot - Current game state snapshot
 * @param {string} playerId - Player ID to check
 * @returns {boolean} True if player should see mini-game
 */
export function shouldShowMiniGame(snapshot, playerId) {
  if (!snapshot || !snapshot.round) return false;
  if (snapshot.phase !== 'setup') return false;
  if (snapshot.round.wordmasterId === playerId) return false;
  return true;
}

/**
 * Check if player has mini-game advantage
 * @param {Object} snapshot - Current game state snapshot
 * @param {string} playerId - Player ID to check
 * @returns {boolean} True if player won mini-game this round
 */
export function hasMiniGameAdvantage(snapshot, playerId) {
  if (!snapshot || !snapshot.players) return false;
  const player = snapshot.players.find(p => p.id === playerId);
  return player?.miniGameWon === true;
}

/**
 * Check if hint has been used by player
 * @param {Object} snapshot - Current game state snapshot
 * @param {string} playerId - Player ID to check
 * @returns {boolean} True if player has used their hint
 */
export function hasHintBeenUsed(snapshot, playerId) {
  if (!snapshot || !snapshot.players) return false;
  const player = snapshot.players.find(p => p.id === playerId);
  return player?.hintUsed === true;
}

/**
 * Get hinted option ID from current round
 * @param {Object} snapshot - Current game state snapshot
 * @returns {string|null} Option ID that is hinted, or null
 */
export function getHintedOptionId(snapshot) {
  if (!snapshot || !snapshot.round) return null;
  return snapshot.round.hintedOptionId || null;
}

/**
 * Check if option is available for selection
 * (Not discarded and not hinted)
 * @param {string} optionId - Option ID to check
 * @param {Object} snapshot - Current game state snapshot
 * @returns {boolean} True if option can be selected
 */
export function isOptionSelectable(optionId, snapshot) {
  if (!snapshot || !snapshot.round) return true;
  if (optionId === snapshot.round.discardedOptionId) return false;
  if (optionId === snapshot.round.hintedOptionId) return false;
  return true;
}

/**
 * Get available options for selection
 * (Excludes discarded and hinted options)
 * @param {Object} snapshot - Current game state snapshot
 * @returns {Array} Array of selectable option IDs
 */
export function getSelectableOptions(snapshot) {
  if (!snapshot || !snapshot.round || !snapshot.round.options) return [];
  return snapshot.round.options
    .filter(opt => isOptionSelectable(opt.id, snapshot))
    .map(opt => opt.id);
}
