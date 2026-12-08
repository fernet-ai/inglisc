import AsyncStorage from '@react-native-async-storage/async-storage';

const NICKNAME_KEY = '@inglisc/saved-nickname';
const HAS_JOINED_KEY = '@inglisc/has-joined-lobby';
const SESSION_TIMESTAMP_KEY = '@inglisc/session-timestamp';
const SESSION_TIMEOUT_MS = 24 * 60 * 60 * 1000; // 24 ore

export const SessionManager = {
  // Salva il nickname dopo il primo join riuscito
  async saveNickname(nickname) {
    try {
      console.log('💾 SessionManager: Salvando nickname:', nickname);
      await AsyncStorage.setItem(NICKNAME_KEY, nickname);
      await AsyncStorage.setItem(HAS_JOINED_KEY, 'true');
      await AsyncStorage.setItem(SESSION_TIMESTAMP_KEY, String(Date.now()));
      console.log('✅ SessionManager: Nickname salvato con successo in AsyncStorage');
    } catch (error) {
      console.error('❌ SessionManager: Errore salvataggio nickname:', error);
      throw error;
    }
  },

  // Carica il nickname salvato (con controllo scadenza)
  async loadNickname() {
    try {
      console.log('📖 SessionManager: Caricando nickname...');
      const hasJoined = await AsyncStorage.getItem(HAS_JOINED_KEY);
      console.log('📖 SessionManager: hasJoined =', hasJoined);
      
      if (hasJoined === 'true') {
        // Verifica se la sessione è scaduta (24 ore)
        const timestamp = await AsyncStorage.getItem(SESSION_TIMESTAMP_KEY);
        if (timestamp) {
          const sessionAge = Date.now() - parseInt(timestamp);
          console.log('📖 SessionManager: Session age =', Math.floor(sessionAge / 1000), 'secondi');
          if (sessionAge > SESSION_TIMEOUT_MS) {
            // Sessione scaduta, pulisci
            console.log('⏱️ SessionManager: Sessione scaduta, pulizia in corso...');
            await this.clearSession();
            return '';
          }
        }
        const nickname = await AsyncStorage.getItem(NICKNAME_KEY);
        console.log('✅ SessionManager: Nickname caricato:', nickname);
        return nickname || '';
      }
      console.log('⚠️ SessionManager: Nessuna sessione valida, restituito stringa vuota');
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
        HAS_JOINED_KEY,
        SESSION_TIMESTAMP_KEY
      ]);
      console.log('✅ SessionManager: Sessione cancellata con successo');
    } catch (error) {
      console.error('❌ SessionManager: Errore cancellazione sessione:', error);
    }
  },

  // Verifica se c'è una sessione valida
  async hasValidSession() {
    try {
      const hasJoined = await AsyncStorage.getItem(HAS_JOINED_KEY);
      if (hasJoined !== 'true') return false;

      const timestamp = await AsyncStorage.getItem(SESSION_TIMESTAMP_KEY);
      if (!timestamp) return false;

      const sessionAge = Date.now() - parseInt(timestamp);
      if (sessionAge > SESSION_TIMEOUT_MS) {
        // Sessione scaduta
        await this.clearSession();
        return false;
      }
      return true;
    } catch {
      return false;
    }
  },

  // Aggiorna il timestamp della sessione (ogni volta che si fa un'azione)
  async updateSessionTimestamp() {
    try {
      const hasJoined = await AsyncStorage.getItem(HAS_JOINED_KEY);
      if (hasJoined === 'true') {
        await AsyncStorage.setItem(SESSION_TIMESTAMP_KEY, String(Date.now()));
      }
    } catch {
      // Silenziosamente fallisci
    }
  },

  // Pulisce sessioni fantasma del client (quando riapri l'app)
  async cleanupGhostSessions() {
    try {
      const timestamp = await AsyncStorage.getItem(SESSION_TIMESTAMP_KEY);
      if (timestamp) {
        const sessionAge = Date.now() - parseInt(timestamp);
        if (sessionAge > SESSION_TIMEOUT_MS) {
          await this.clearSession();
          return { cleaned: true, reason: 'Session expired after 24 hours' };
        }
      }
      return { cleaned: false };
    } catch (error) {
      console.error('Errore cleanup sessioni fantasma:', error);
      return { cleaned: false, error };
    }
  },
};
