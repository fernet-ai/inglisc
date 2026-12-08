import { useEffect, useState } from 'react';
import { SessionManager } from './SessionManager';

/**
 * Hook per ottenere il nickname salvato dell'utente
 * Usato per mostrare il nome fisso in alto durante il game
 */
export function usePlayerNickname() {
  const [nickname, setNickname] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadNickname = async () => {
      try {
        const saved = await SessionManager.loadNickname();
        setNickname(saved);
      } catch (error) {
        console.error('Errore caricamento nickname hook:', error);
      } finally {
        setLoading(false);
      }
    };

    loadNickname();
  }, []);

  return { nickname, loading };
}
