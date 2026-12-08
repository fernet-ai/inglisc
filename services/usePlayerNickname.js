import { useEffect, useState } from 'react';
import { SessionManager } from './SessionManager';

/**
 * Hook per ottenere il nickname salvato dell'utente
 * Usato per mostrare il nome fisso in alto durante il game e nel menu
 * Ricarica quando entra in una sessione
 */
export function usePlayerNickname() {
  const [nickname, setNickname] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadNickname = async () => {
      try {
        const saved = await SessionManager.loadNickname();
        console.log('✅ Nickname caricato dal hook:', saved);
        setNickname(saved || '');
      } catch (error) {
        console.error('❌ Errore caricamento nickname hook:', error);
        setNickname('');
      } finally {
        setLoading(false);
      }
    };

    // Carica subito al mount
    void loadNickname();
    
    // Ricarica il nickname ogni 1 secondo (per catturare aggiornamenti dal SessionManager)
    const interval = setInterval(loadNickname, 1000);
    return () => clearInterval(interval);
  }, []);

  return { nickname, loading };
}
