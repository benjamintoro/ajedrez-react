// rules.js

// --- Ayudas básicas ---
export const isWhite = (piece) => piece === piece.toUpperCase();
export const isBlack = (piece) => piece === piece.toLowerCase();

// --- Función Principal: ¿Es válido el movimiento (Geometría)? ---
export const isValidMove = (start, end, piece, board, hasMoved) => {
  const [startRow, startCol] = start;
  const [endRow, endCol] = end;
  const destinationPiece = board[endRow][endCol];
  if (destinationPiece) {
    if (isWhite(piece) && isWhite(destinationPiece)) return false;
    if (isBlack(piece) && isBlack(destinationPiece)) return false;
  }
  const type = piece.toLowerCase();
  switch (type) {
    case 'p': return isValidPawnMove(start, end, piece, board);
    case 'r': return isValidRookMove(start, end, board);
    case 'n': return isValidKnightMove(start, end);
    case 'b': return isValidBishopMove(start, end, board);
    case 'q': return isValidQueenMove(start, end, board);
    case 'k': return isValidKingMove(start, end, piece, board, hasMoved);
    default: return false;
  }
};

// --- AYUDAS DE MOVIMIENTO ---
const isPathClear = (start, end, board) => {
  const [startRow, startCol] = start; const [endRow, endCol] = end;
  const dx = endRow - startRow; const dy = endCol - startCol;
  const stepRow = dx === 0 ? 0 : (dx > 0 ? 1 : -1);
  const stepCol = dy === 0 ? 0 : (dy > 0 ? 1 : -1);
  let currentRow = startRow + stepRow; let currentCol = startCol + stepCol;
  while (currentRow !== endRow || currentCol !== endCol) {
    if (board[currentRow][currentCol] !== null) return false;
    currentRow += stepRow; currentCol += stepCol;
  }
  return true;
};

export const isSquareUnderAttack = (board, row, col, defenderColor) => {
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      const piece = board[i][j];
      if (!piece) continue;
      const isEnemy = (defenderColor === 'white' && isBlack(piece)) || (defenderColor === 'black' && isWhite(piece));
      if (isEnemy) {
        // Usamos un Set vacío para hasMoved porque para atacar no importa el enroque
        if (isValidMove([i, j], [row, col], piece, board, new Set())) return true;
      }
    }
  }
  return false;
};

// --- LÓGICA DE PIEZAS INDIVIDUALES ---
const isValidPawnMove = (start, end, piece, board) => {
  const [startRow, startCol] = start; const [endRow, endCol] = end;
  const destinationPiece = board[endRow][endCol];
  const direction = isWhite(piece) ? -1 : 1;
  const startRowForPawn = isWhite(piece) ? 6 : 1;
  if (startCol === endCol && endRow === startRow + direction) return destinationPiece === null;
  if (startCol === endCol && endRow === startRow + (direction * 2)) {
    const middleRow = startRow + direction;
    return startRow === startRowForPawn && board[middleRow][startCol] === null && destinationPiece === null;
  }
  if (Math.abs(startCol - endCol) === 1 && endRow === startRow + direction) return destinationPiece !== null;
  return false;
};
const isValidRookMove = (start, end, board) => {
  const [startRow, startCol] = start; const [endRow, endCol] = end;
  if (startRow !== endRow && startCol !== endCol) return false;
  return isPathClear(start, end, board);
};
const isValidKnightMove = (start, end) => {
  const [startRow, startCol] = start; const [endRow, endCol] = end;
  const diff = Math.abs(startRow - endRow) * Math.abs(startCol - endCol);
  return diff === 2;
};
const isValidBishopMove = (start, end, board) => {
  const [startRow, startCol] = start; const [endRow, endCol] = end;
  if (Math.abs(startRow - endRow) !== Math.abs(startCol - endCol)) return false;
  return isPathClear(start, end, board);
};
const isValidQueenMove = (start, end, board) => {
  return isValidRookMove(start, end, board) || isValidBishopMove(start, end, board);
};
const isValidKingMove = (start, end, piece, board, hasMoved) => {
  const [startRow, startCol] = start; const [endRow, endCol] = end;
  const rowDiff = Math.abs(startRow - endRow); const colDiff = Math.abs(startCol - endCol);
  if (rowDiff <= 1 && colDiff <= 1) return true;
  if (rowDiff === 0 && colDiff === 2 && !hasMoved.has(`${startRow}-${startCol}`)) {
    const isKingside = endCol > startCol;
    const rookCol = isKingside ? 7 : 0; const rookRow = startRow;
    if (hasMoved.has(`${rookRow}-${rookCol}`)) return false;
    const rookPiece = board[rookRow][rookCol];
    if (!rookPiece || rookPiece.toLowerCase() !== 'r') return false;
    if (!isPathClear(start, [rookRow, rookCol], board)) return false;
    const color = isWhite(piece) ? 'white' : 'black';
    if (isSquareUnderAttack(board, startRow, startCol, color)) return false;
    const middleCol = isKingside ? 5 : 3;
    if (isSquareUnderAttack(board, startRow, middleCol, color)) return false;
    return true;
  }
  return false;
};

// --- SEGURIDAD Y FINAL DEL JUEGO ---

export const findKing = (board, color) => {
  const kingChar = color === 'white' ? 'K' : 'k';
  for (let i = 0; i < 8; i++) { 
    for (let j = 0; j < 8; j++) { 
      if (board[i][j] === kingChar) return [i, j]; 
    } 
  }
  return null;
};

export const isKingInCheck = (board, kingColor) => {
  const kingPos = findKing(board, kingColor);
  if (!kingPos) return false;
  return isSquareUnderAttack(board, kingPos[0], kingPos[1], kingColor);
};

export const isMoveLegal = (start, end, piece, board, hasMoved) => {
  if (!isValidMove(start, end, piece, board, hasMoved)) return false;
  const tempBoard = board.map(row => [...row]);
  tempBoard[end[0]][end[1]] = piece;
  tempBoard[start[0]][start[1]] = null;
  const myColor = isWhite(piece) ? 'white' : 'black';
  if (isKingInCheck(tempBoard, myColor)) return false;
  return true;
};

// --- NUEVA FUNCIÓN AUXILIAR ---
// Revisa si un color tiene AL MENOS UN movimiento legal disponible
const hasAnyLegalMoves = (board, color, hasMoved) => {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (piece && ((color === 'white' && isWhite(piece)) || (color === 'black' && isBlack(piece)))) {
        for (let targetR = 0; targetR < 8; targetR++) {
          for (let targetC = 0; targetC < 8; targetC++) {
            if (isMoveLegal([r, c], [targetR, targetC], piece, board, hasMoved)) {
              return true; // ¡Encontramos uno! No está bloqueado.
            }
          }
        }
      }
    }
  }
  return false; // No se encontró ningún movimiento legal
};

// JAQUE MATE: Está en jaque Y NO tiene movimientos
export const isCheckmate = (board, color, hasMoved) => {
  if (!isKingInCheck(board, color)) return false;
  return !hasAnyLegalMoves(board, color, hasMoved);
};

// AHOGADO (Stalemate): NO está en jaque Y NO tiene movimientos
export const isStalemate = (board, color, hasMoved) => {
  if (isKingInCheck(board, color)) return false;
  return !hasAnyLegalMoves(board, color, hasMoved);
};