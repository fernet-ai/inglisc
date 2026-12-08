import AsyncStorage from '@react-native-async-storage/async-storage';

const NICKNAME_KEY = '@inglisc/saved-nickname';
const HAS_JOINED_KEY = '@inglisc/has-joined-lobby';

export const SessionManager = {
  // Salva il nickname indefinitamente (nessun TTL)
  async saveNickname(nickname) {
    try {
      console.log('💾 SessionManager: Salvando nickname:', nickname);
      await AsyncStorage.setItem(NICKNAME_KEY, nickname);
      await AsyncStorage.setItem(HAS_JOINED_KEY, 'true');
      console.log('✅ SessionManager: Nickname salvato con successo in AsyncStorage (indefinito)');
    } catch (error) {
      console.error('❌ SessionManager: Errore salvataggio nickname:', error);
      throw error;
    }
  },

  // Carica il nickname salvato (senza scadenza)
  async loadNickname() {
    try {
      console.log('📖 SessionManager: Caricando nickname...');
      const hasJoined = await AsyncStorage.getItem(HAS_JOINED_KEY);
      console.log('📖 SessionManager: hasJoined =', hasJoined);
      
      if (hasJoined === 'true') {
        const nickname = await AsyncStorage.getItem(NICKNAME_KEY);
        console.log('✅ SessionManager: Nickname caricato:', nickname);
        return nickname || '';
      }
      console.log('⚠️ SessionManager: Nessun nickname salvato, restituito stringa vuota');
      return '';
    } catch (error) {
      console.error('❌ SessionManager: Errore caricamento nickname:', error);
      return '';
    }
  },

  // Cancella nickname e cronologia al logout volontario
  async clearSession() {
    try {
      console.log('🗑️ SessionManager: Cancellando sessione...');
      await AsyncStorage.multiRemove([
        NICKNAME_KEY,
        HAS_JOINED_KEY
      ]);
      console.log('✅ SessionManager: Sessione cancellata con successo');
    } catch (error) {
      console.error('❌ SessionManager: Errore cancellazione sessione:', error);
    }
  },

  // Verifica se c'è un nickname salvato
  async hasValidSession() {
    try {
      const hasJoined = await AsyncStorage.getItem(HAS_JOINED_KEY);
      return hasJoined === 'true';
    } catch {
      return false;
    }
  },
};
