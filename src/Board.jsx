// Board.jsx
import React, { useState, useEffect } from 'react';
import Square from './Square';
import { isMoveLegal, isWhite, isBlack, isCheckmate, isStalemate, isKingInCheck, findKing } from './rules';

// --- CONFIGURACIÓN Y SONIDOS ---
const INITIAL_TIME = 600;
const playSound = (type) => {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  const ctx = new AudioContext(); const osc = ctx.createOscillator(); const gain = ctx.createGain();
  osc.connect(gain); gain.connect(ctx.destination); const now = ctx.currentTime;
  if (type==='move'){ osc.frequency.setValueAtTime(150,now); osc.frequency.exponentialRampToValueAtTime(40,now+0.1); gain.gain.setValueAtTime(0.3,now); gain.gain.linearRampToValueAtTime(0,now+0.1); osc.start(now); osc.stop(now+0.1); }
  else if (type==='capture'){ osc.type='triangle'; osc.frequency.setValueAtTime(400,now); osc.frequency.exponentialRampToValueAtTime(50,now+0.1); gain.gain.setValueAtTime(0.4,now); gain.gain.linearRampToValueAtTime(0,now+0.1); osc.start(now); osc.stop(now+0.1); }
  else if (type==='end'){ osc.type='triangle'; osc.frequency.setValueAtTime(100,now); gain.gain.setValueAtTime(0.6,now); gain.gain.linearRampToValueAtTime(0,now+1.5); osc.start(now); osc.stop(now+1.5); }
  else if (type==='check'){ osc.type='sine'; osc.frequency.setValueAtTime(600,now); gain.gain.setValueAtTime(0.3,now); gain.gain.setValueAtTime(0,now+0.1); gain.gain.setValueAtTime(0.3,now+0.15); gain.gain.linearRampToValueAtTime(0,now+0.3); osc.start(now); osc.stop(now+0.3); }
};

const initialBoardSetup = [
  ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'], ['p', 'p', 'p', 'p', 'p', 'p', 'p', 'p'],
  [null,null,null,null,null,null,null,null],[null,null,null,null,null,null,null,null],
  [null,null,null,null,null,null,null,null],[null,null,null,null,null,null,null,null],
  ['P', 'P', 'P', 'P', 'P', 'P', 'P', 'P'], ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'],
];
const pieceIcons = { 'r':'♜', 'n':'♞', 'b':'♝', 'q':'♛', 'k':'♚', 'p':'♟', 'R':'♖', 'N':'♘', 'B':'♗', 'Q':'♕', 'K':'♔', 'P':'♙' };
const pieceValues = { 'p':1, 'n':3, 'b':3, 'r':5, 'q':9, 'k':0 }; // Valores para calcular ventaja
const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']; const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'];
const formatTime = (seconds) => { const m=Math.floor(seconds/60); const s=seconds%60; return `${m}:${s<10?'0':''}${s}`; };

export default function Board() {
  const [board, setBoard] = useState(initialBoardSetup);
  const [turn, setTurn] = useState('white');
  const [selectedPosition, setSelectedPosition] = useState(null);
  const [possibleMoves, setPossibleMoves] = useState([]);
  const [hasMoved, setHasMoved] = useState(new Set());
  const [gameMode, setGameMode] = useState('pvp');
  const [whiteTime, setWhiteTime] = useState(INITIAL_TIME);
  const [blackTime, setBlackTime] = useState(INITIAL_TIME);
  const [pgnMoves, setPgnMoves] = useState([]);
  const [gameHistory, setGameHistory] = useState([]);
  const [loserColor, setLoserColor] = useState(null);
  const [isFlipped, setIsFlipped] = useState(false);
  const [promotionPending, setPromotionPending] = useState(null);
  const [capturedPieces, setCapturedPieces] = useState({ white: [], black: [] });
  const [drawReason, setDrawReason] = useState(null);

  // --- NUEVOS ESTADOS ---
  const [lastMove, setLastMove] = useState(null); // { from: [r,c], to: [r,c] }
  const [materialScore, setMaterialScore] = useState({ white: 0, black: 0 }); // Puntuación

  const isGameOver = loserColor !== null || drawReason !== null;

  // Cargar estado inicial
  useEffect(() => {
    const saved = localStorage.getItem('chessGameState_v3');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setBoard(parsed.board); setTurn(parsed.turn); setHasMoved(new Set(parsed.hasMoved));
        setPgnMoves(parsed.pgnMoves); setWhiteTime(parsed.whiteTime); setBlackTime(parsed.blackTime);
        setGameMode(parsed.gameMode); setCapturedPieces(parsed.capturedPieces || {white:[],black:[]});
        setDrawReason(parsed.drawReason); setLoserColor(parsed.loserColor);
        setLastMove(parsed.lastMove || null); // Cargar último movimiento
      } catch (e) { console.error(e); }
    }
  }, []);

  // Guardar estado
  useEffect(() => {
    const stateToSave = {
      board, turn, pgnMoves, whiteTime, blackTime, gameMode, loserColor,
      hasMoved: Array.from(hasMoved), capturedPieces, drawReason, lastMove
    };
    localStorage.setItem('chessGameState_v3', JSON.stringify(stateToSave));
    
    // Calcular material cada vez que cambia el tablero
    calculateMaterial();
  }, [board, turn, whiteTime, blackTime, gameMode, loserColor, hasMoved, capturedPieces, drawReason, lastMove]);

  // Función para calcular ventaja material
  const calculateMaterial = () => {
    let white = 0;
    let black = 0;
    // Recorremos el tablero contando material VIVO
    for(let i=0; i<8; i++) {
      for(let j=0; j<8; j++) {
        const p = board[i][j];
        if(p) {
          const val = pieceValues[p.toLowerCase()] || 0;
          if(isWhite(p)) white += val; else black += val;
        }
      }
    }
    setMaterialScore({ white, black });
  };

  // Reloj
  useEffect(() => {
    if (isGameOver) return;
    const timer = setInterval(() => {
      if (turn === 'white') setWhiteTime(t => t<=0 ? (setLoserColor('white'), 0) : t-1);
      else setBlackTime(t => t<=0 ? (setLoserColor('black'), 0) : t-1);
    }, 1000);
    return () => clearInterval(timer);
  }, [turn, isGameOver]);

  // IA
  useEffect(() => {
    if (gameMode === 'cpu' && turn === 'black' && !isGameOver && !promotionPending) {
      const timeout = setTimeout(() => makeAIMove(), 500);
      return () => clearTimeout(timeout);
    }
  }, [turn, gameMode, isGameOver, promotionPending]);

  const makeAIMove = () => {
    const blackPieces = [];
    for(let i=0;i<8;i++) for(let j=0;j<8;j++) if(board[i][j] && isBlack(board[i][j])) blackPieces.push({r:i,c:j,p:board[i][j]});
    let allMoves = [];
    for(let p of blackPieces) {
      for(let r=0;r<8;r++) for(let c=0;c<8;c++) {
        if(isMoveLegal([p.r,p.c],[r,c],p.p,board,hasMoved)) {
          allMoves.push({from:[p.r,p.c],to:[r,c],piece:p.p,target:board[r][c],score:board[r][c]?10:1});
        }
      }
    }
    if(allMoves.length===0) return;
    allMoves.sort((a,b)=>b.score-a.score);
    const topMoves = allMoves.slice(0, 3);
    const selectedMove = topMoves[Math.floor(Math.random() * topMoves.length)];
    const isPawn = selectedMove.piece.toLowerCase() === 'p';
    const isLastRank = selectedMove.to[0] === 7;
    executeMove(selectedMove.from[0],selectedMove.from[1],selectedMove.to[0],selectedMove.to[1],selectedMove.piece,selectedMove.target,(isPawn&&isLastRank)?'q':null);
  };

  const handleSquareClick = (row, col) => {
    if (isGameOver || promotionPending) return;
    if (gameMode === 'cpu' && turn === 'black') return;
    if (!selectedPosition) {
      const piece = board[row][col]; if (!piece) return;
      if ((turn==='white'&&!isWhite(piece))||(turn==='black'&&!isBlack(piece))) return;
      setSelectedPosition([row, col]); return;
    }
    const [selectedRow, selectedCol] = selectedPosition;
    if (selectedRow === row && selectedCol === col) { setSelectedPosition(null); return; }
    const pieceToMove = board[selectedRow][selectedCol]; const targetPiece = board[row][col];
    if (targetPiece) {
      const isSameColor = (turn==='white'&&isWhite(targetPiece))||(turn==='black'&&isBlack(targetPiece));
      if (isSameColor) { setSelectedPosition([row, col]); return; }
    }
    if (isMoveLegal([selectedRow, selectedCol], [row, col], pieceToMove, board, hasMoved)) {
      const isPawn = pieceToMove.toLowerCase() === 'p';
      const isLastRank = (turn === 'white' && row === 0) || (turn === 'black' && row === 7);
      if (isPawn && isLastRank) {
        setPromotionPending({ from:[selectedRow,selectedCol], to:[row,col], piece:pieceToMove, targetPiece });
        return; 
      }
      executeMove(selectedRow, selectedCol, row, col, pieceToMove, targetPiece);
    } else { setSelectedPosition(null); }
  };

  const executeMove = (startRow, startCol, endRow, endCol, piece, capturedPiece, promoteTo = null) => {
    setGameHistory(prev => [...prev, {
      board:board.map(r=>[...r]), turn, hasMoved:new Set(hasMoved), pgnMoves:[...pgnMoves],
      loserColor, whiteTime, blackTime, capturedPieces, drawReason, lastMove
    }]);

    const newBoard = board.map(r => [...r]);
    let moveSan = "";
    const finalPiece = promoteTo ? (turn==='white'?promoteTo.toUpperCase():promoteTo.toLowerCase()) : piece;
    const pieceChar = piece.toUpperCase(); const destCoords = `${files[endCol]}${ranks[endRow]}`;
    const isCapture = capturedPiece !== null;

    let newCapturedPieces = { ...capturedPieces };
    if (isCapture) {
      const capturedColor = isWhite(capturedPiece) ? 'white' : 'black';
      newCapturedPieces[capturedColor] = [...newCapturedPieces[capturedColor], capturedPiece];
    }

    if (pieceChar === 'K' && Math.abs(endCol - startCol) === 2) {
      const isKingside = endCol > startCol; moveSan = isKingside ? "O-O" : "O-O-O";
      const rookRow=startRow; const oldRookCol=isKingside?7:0; const newRookCol=isKingside?5:3;
      newBoard[rookRow][newRookCol]=newBoard[rookRow][oldRookCol]; newBoard[rookRow][oldRookCol]=null;
    } else if (pieceChar === 'P') {
      moveSan = isCapture ? `${files[startCol]}x${destCoords}` : destCoords;
      if (promoteTo) moveSan += `=${promoteTo.toUpperCase()}`;
    } else { moveSan = `${pieceChar}${isCapture?'x':''}${destCoords}`; }

    newBoard[endRow][endCol] = finalPiece; newBoard[startRow][startCol] = null;
    const newHasMoved = new Set(hasMoved); newHasMoved.add(`${startRow}-${startCol}`);
    if(pieceChar==='K'&&Math.abs(endCol-startCol)===2) newHasMoved.add(`${startRow}-${endCol>startCol?7:0}`);
    
    const nextTurn = turn === 'white' ? 'black' : 'white';
    let soundToPlay = isCapture ? 'capture' : 'move';
    let currentDrawReason = null; let currentLoserColor = null;
    
    if (isCheckmate(newBoard, nextTurn, newHasMoved)) {
      moveSan += "#"; currentLoserColor = nextTurn; soundToPlay = 'end';
    } else if (isStalemate(newBoard, nextTurn, newHasMoved)) {
      currentDrawReason = 'stalemate'; soundToPlay = 'end';
    } else if (isKingInCheck(newBoard, nextTurn)) {
      moveSan += "+"; soundToPlay = 'check';
    }
    if (promoteTo) soundToPlay = 'promote';
    playSound(soundToPlay);

    setBoard(newBoard); setPgnMoves(prev=>[...prev, moveSan]); setHasMoved(newHasMoved);
    setTurn(nextTurn); setSelectedPosition(null); setPromotionPending(null);
    setCapturedPieces(newCapturedPieces); setDrawReason(currentDrawReason); setLoserColor(currentLoserColor);
    
    // GUARDAR ÚLTIMO MOVIMIENTO (Para resaltar)
    setLastMove({ from: [startRow, startCol], to: [endRow, endCol] });
  };

  const handlePromotionSelect = (t) => { if(!promotionPending)return; executeMove(promotionPending.from[0],promotionPending.from[1],promotionPending.to[0],promotionPending.to[1],promotionPending.piece,promotionPending.targetPiece,t); };
  
  const handleRestart = () => {
    if(confirm("¿Reiniciar?")){
      localStorage.removeItem('chessGameState_v3');
      setBoard(initialBoardSetup); setTurn('white'); setHasMoved(new Set()); setPgnMoves([]);
      setGameHistory([]); setLoserColor(null); setSelectedPosition(null); setPromotionPending(null);
      setWhiteTime(INITIAL_TIME); setBlackTime(INITIAL_TIME); setCapturedPieces({white:[], black:[]}); 
      setDrawReason(null); setLastMove(null); setMaterialScore({white:0, black:0});
      playSound('move');
    }
  };

  const handleUndo = () => {
    if(gameHistory.length===0)return; const prev=gameHistory[gameHistory.length-1];
    setBoard(prev.board); setTurn(prev.turn); setHasMoved(prev.hasMoved); pgnMoves(prev.pgnMoves);
    setLoserColor(prev.loserColor); setWhiteTime(prev.whiteTime); setBlackTime(prev.blackTime);
    setCapturedPieces(prev.capturedPieces); setDrawReason(prev.drawReason); setLastMove(prev.lastMove);
    setGameHistory(p=>p.slice(0,-1));
  };
  const handleExport=()=>{let s="";for(let i=0;i<pgnMoves.length;i+=2)s+=`${Math.floor(i/2)+1}. ${pgnMoves[i]} ${pgnMoves[i+1]||""} `;navigator.clipboard.writeText(s);alert("Copiado!");};

  // --- RENDERIZADO ---
  let loserKingPos = null; if (loserColor) loserKingPos = findKing(board, loserColor);
  const boardElements = [];
  const rows = isFlipped ? [7,6,5,4,3,2,1,0].reverse() : [0,1,2,3,4,5,6,7];
  const cols = isFlipped ? [0,1,2,3,4,5,6,7].reverse() : [0,1,2,3,4,5,6,7];
  
  // Calcular diferencia de puntaje para mostrar
  const scoreDiff = materialScore.white - materialScore.black;

  rows.forEach(i=>{ cols.forEach(j=>{
    const isBlackSq=(i+j)%2===1; const key=`${i}-${j}`; const pieceCode=board[i][j];
    const isSelected=selectedPosition&&selectedPosition[0]===i&&selectedPosition[1]===j;
    const isHint=possibleMoves.includes(key); let isCheckmateSquare=false;
    if(loserColor&&loserKingPos&&loserKingPos[0]===i&&loserKingPos[1]===j)isCheckmateSquare=true;
    
    // Verificar si es parte del último movimiento
    const isLast = lastMove && ((lastMove.from[0]===i && lastMove.from[1]===j) || (lastMove.to[0]===i && lastMove.to[1]===j));

    let rC=null,fC=null; if(!isFlipped){if(j===0)rC=8-i;if(i===7)fC=files[j];}else{if(j===7)rC=8-i;if(i===0)fC=files[j];}
    
    boardElements.push(<div key={key} onClick={()=>handleSquareClick(i,j)}><Square isBlack={isBlackSq} isSelected={isSelected} isCheckmate={isCheckmateSquare} isHint={isHint&&!pieceCode} isLastMove={isLast} rank={rC} file={fC}>{pieceCode&&( <div style={isHint?{boxShadow:'inset 0 0 0 4px rgba(0,0,0,0.2)',borderRadius:'50%',width:'100%',height:'100%'}:{}}>{(isCheckmateSquare&&loserColor)?<span className="flipped-king">{pieceIcons[pieceCode]}</span>:pieceIcons[pieceCode]}</div>)}</Square></div>);
  });});

  let gameStatusTitle = `Turno: ${turn==='white'?'Blancas':'Negras'}`;
  if (loserColor) gameStatusTitle = `¡Ganan ${loserColor==='white'?'Negras':'Blancas'}!`;
  else if (drawReason === 'stalemate') gameStatusTitle = "¡Tablas por Ahogado!";

  const renderCaptured = (pieces) => pieces.map((p, i) => <span key={i}>{pieceIcons[p]}</span>);

  return (
    <div className="game-container">
      <div className="game-board-area">
        {promotionPending && (<div className="promotion-modal"><div onClick={()=>handlePromotionSelect('q')}>♕</div><div onClick={()=>handlePromotionSelect('r')}>♖</div><div onClick={()=>handlePromotionSelect('b')}>♗</div><div onClick={()=>handlePromotionSelect('n')}>♘</div></div>)}

        {/* BARRA SUPERIOR */}
        <div className="status-bar">
          <div className={`timer-container ${turn === 'black' ? 'active-side' : ''}`}>
             <div className="timer">
                Negras {scoreDiff < 0 ? <span className="score-badge">+{Math.abs(scoreDiff)}</span> : ''}
                <div style={{fontSize:'14px', marginTop:'2px'}}>⏱ {formatTime(blackTime)}</div>
             </div>
             <div className="captured-pieces">{renderCaptured(capturedPieces.white)}</div>
          </div>
          
          <div className={`timer-container ${turn === 'white' ? 'active-side' : ''}`}>
             <div className="timer">
                Blancas {scoreDiff > 0 ? <span className="score-badge">+{scoreDiff}</span> : ''}
                <div style={{fontSize:'14px', marginTop:'2px'}}>⏱ {formatTime(whiteTime)}</div>
             </div>
             <div className="captured-pieces">{renderCaptured(capturedPieces.black)}</div>
          </div>
        </div>
        
        <h2 style={{color:'#cfd8dc',fontSize:'20px',margin:'10px 0', height: '30px'}}>{gameStatusTitle}</h2>
        <div className="board">{boardElements}</div>
        
        <div className="controls-area">
          <button onClick={handleUndo} disabled={gameHistory.length===0}>↶ Deshacer</button>
          <button onClick={handleRestart}>↻ Reiniciar</button>
          <button onClick={()=>setIsFlipped(!isFlipped)}>⇅ Voltear</button>
          <button onClick={()=>{setGameMode(gameMode==='pvp'?'cpu':'pvp');handleRestart();}} style={{background:gameMode==='cpu'?'#e67e22':''}}>{gameMode==='pvp'?'👤vs👤':'👤vs🤖'}</button>
        </div>
        {loserColor && <div className="checkmate-overlay">CHECKMATE</div>}
        {drawReason === 'stalemate' && <div className="checkmate-overlay" style={{fontSize:'60px', textShadow:'0 0 20px #546e7a'}}>STALEMATE</div>}
      </div>
      <div className="right-panel"><div className="game-info"><h3>Historial</h3><ul className="history-list">{pgnMoves.map((m,i)=>i%2===0?<li key={i}><span className="move-number">{Math.floor(i/2)+1}.</span><span style={{width:'90px',display:'inline-block'}}>{m}</span>{pgnMoves[i+1]}</li>:null)}</ul></div><div className="export-area"><button onClick={handleExport}>📋 Copiar PGN</button></div></div>
    </div>
  );
}