/** Sesión eliminada que se puede restaurar (`GET /cpsn-sessions/trash` y `/plenary-sessions/trash`). */
export type DeletedSession = {
  id: string;
  period: number;
  /** Solo dígitos, p. ej. "006". */
  sequence: string;
  /** P. ej. "006-2026-CPSN/JNJ". */
  fullNumber: string;
  sessionDate: string;
  /** Código del catálogo `sessionTypes`. */
  sessionType: string;
  /** Usuario que la eliminó. */
  deletedBy: string;
  deletedAt: string;
};
