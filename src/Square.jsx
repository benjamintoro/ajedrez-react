// Square.jsx
import React from 'react';

export default function Square({ isBlack, isSelected, isCheckmate, isHint, isLastMove, rank, file, children }) {
  // Base class
  let className = isBlack ? 'square black-square' : 'square white-square';
  
  // Prioridades de color:
  if (isCheckmate) {
    className += ' checkmate-square';
  } else if (isSelected) {
    className += ' selected-square';
  } else if (isLastMove) {
    className += ' last-move-square'; // ¡NUEVA CLASE!
  }
  
  // Color texto coordenadas
  const coordColor = isBlack ? '#cfd8dc' : '#263238';

  return (
    <div className={className} style={{ position: 'relative' }}>
      
      {/* Coordenadas */}
      {rank && ( <span style={{ position:'absolute', top:'2px', left:'4px', fontSize:'10px', fontWeight:'bold', color:coordColor, pointerEvents:'none' }}>{rank}</span> )}
      {file && ( <span style={{ position:'absolute', bottom:'0px', right:'4px', fontSize:'10px', fontWeight:'bold', color:coordColor, pointerEvents:'none' }}>{file}</span> )}

      {/* Pieza */}
      <div style={{ zIndex: 2, position: 'relative' }}>{children}</div>

      {/* Hint (Puntito) */}
      {isHint && (
        <div style={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
          width: '20px', height: '20px', borderRadius: '50%',
          backgroundColor: 'rgba(0, 0, 0, 0.2)', zIndex: 1, pointerEvents: 'none'
        }} />
      )}
    </div>
  );
}