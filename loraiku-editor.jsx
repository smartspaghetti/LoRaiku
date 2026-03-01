import { useState, useRef, useEffect, useCallback } from "react";

const COLS = 18;
const ROWS = 10;
const MAX_BYTES = 200;
const CHAR_PALETTE = [" ", ".", "/", "\\", "|", "-", "_", "*", "#", "@", "O", "^", "~", "=", "+", "'", "`", ":", "(", ")", "<", ">", "{", "}", "[", "]", "!", "?"];

function createEmptyFrame() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill("."));
}

function frameToString(frame) {
  return frame.map((row) => row.join("")).join("\n");
}

function stringToFrame(str) {
  const lines = str.split("\n");
  return Array.from({ length: ROWS }, (_, r) =>
    Array.from({ length: COLS }, (_, c) => (lines[r] && lines[r][c]) || ".")
  );
}

function getByteCount(frame) {
  const str = frameToString(frame);
  return new TextEncoder().encode(str).length;
}

export default function LoRaikuEditor() {
  const [frames, setFrames] = useState([createEmptyFrame()]);
  const [currentFrame, setCurrentFrame] = useState(0);
  const [selectedChar, setSelectedChar] = useState(".");
  const [isPlaying, setIsPlaying] = useState(false);
  const [fps, setFps] = useState(2);
  const [isDrawing, setIsDrawing] = useState(false);
  const [copiedFrame, setCopiedFrame] = useState(null);
  const [showCopyToast, setShowCopyToast] = useState(false);
  const [tool, setTool] = useState("draw"); // draw, erase, fill
  const [showExport, setShowExport] = useState(false);
  const playRef = useRef(null);
  const gridRef = useRef(null);

  const frame = frames[currentFrame] || createEmptyFrame();
  const byteCount = getByteCount(frame);

  useEffect(() => {
    if (isPlaying && frames.length > 1) {
      playRef.current = setInterval(() => {
        setCurrentFrame((prev) => (prev + 1) % frames.length);
      }, 1000 / fps);
    }
    return () => clearInterval(playRef.current);
  }, [isPlaying, fps, frames.length]);

  const updateCell = useCallback(
    (r, c) => {
      setFrames((prev) => {
        const next = [...prev];
        const f = next[currentFrame].map((row) => [...row]);
        if (tool === "erase") {
          f[r][c] = ".";
        } else {
          f[r][c] = selectedChar;
        }
        next[currentFrame] = f;
        return next;
      });
    },
    [currentFrame, selectedChar, tool]
  );

  const handleMouseDown = (r, c) => {
    if (isPlaying) return;
    setIsDrawing(true);
    if (tool === "fill") {
      floodFill(r, c);
    } else {
      updateCell(r, c);
    }
  };

  const handleMouseEnter = (r, c) => {
    if (isDrawing && !isPlaying && tool !== "fill") {
      updateCell(r, c);
    }
  };

  const handleMouseUp = () => setIsDrawing(false);

  const floodFill = (startR, startC) => {
    setFrames((prev) => {
      const next = [...prev];
      const f = next[currentFrame].map((row) => [...row]);
      const target = f[startR][startC];
      if (target === selectedChar) return prev;
      const stack = [[startR, startC]];
      while (stack.length) {
        const [r, c] = stack.pop();
        if (r < 0 || r >= ROWS || c < 0 || c >= COLS) continue;
        if (f[r][c] !== target) continue;
        f[r][c] = selectedChar;
        stack.push([r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]);
      }
      next[currentFrame] = f;
      return next;
    });
  };

  const addFrame = () => {
    const newFrame = frames[currentFrame].map((row) => [...row]);
    const newFrames = [...frames];
    newFrames.splice(currentFrame + 1, 0, newFrame);
    setFrames(newFrames);
    setCurrentFrame(currentFrame + 1);
  };

  const addBlankFrame = () => {
    const newFrames = [...frames];
    newFrames.splice(currentFrame + 1, 0, createEmptyFrame());
    setFrames(newFrames);
    setCurrentFrame(currentFrame + 1);
  };

  const deleteFrame = () => {
    if (frames.length <= 1) return;
    const newFrames = frames.filter((_, i) => i !== currentFrame);
    setFrames(newFrames);
    setCurrentFrame(Math.min(currentFrame, newFrames.length - 1));
  };

  const copyFrameToClipboard = () => {
    const text = frameToString(frame);
    navigator.clipboard.writeText(text).then(() => {
      setShowCopyToast(true);
      setTimeout(() => setShowCopyToast(false), 2000);
    });
  };

  const clearFrame = () => {
    setFrames((prev) => {
      const next = [...prev];
      next[currentFrame] = createEmptyFrame();
      return next;
    });
  };

  const copyFrameBuffer = () => setCopiedFrame(frame.map((row) => [...row]));
  const pasteFrameBuffer = () => {
    if (!copiedFrame) return;
    setFrames((prev) => {
      const next = [...prev];
      next[currentFrame] = copiedFrame.map((row) => [...row]);
      return next;
    });
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0a0a0a",
        color: "#e0e0e0",
        fontFamily: "'JetBrains Mono', 'Fira Code', 'Courier New', monospace",
        padding: "20px",
        userSelect: "none",
      }}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {/* Header */}
      <div style={{ textAlign: "center", marginBottom: "24px" }}>
        <h1
          style={{
            fontSize: "28px",
            fontWeight: 700,
            color: "#00ff88",
            margin: 0,
            letterSpacing: "4px",
            textTransform: "uppercase",
          }}
        >
          LoRaiku
        </h1>
        <p
          style={{
            fontSize: "12px",
            color: "#666",
            margin: "4px 0 0",
            letterSpacing: "2px",
          }}
        >
          ASCII ART FOR MESH RADIO • {COLS}×{ROWS} • {MAX_BYTES}B MAX
        </p>
      </div>

      <div
        style={{
          display: "flex",
          gap: "20px",
          maxWidth: "900px",
          margin: "0 auto",
          flexWrap: "wrap",
          justifyContent: "center",
        }}
      >
        {/* Left panel - tools */}
        <div style={{ display: "flex", flexDirection: "column", gap: "12px", minWidth: "140px" }}>
          {/* Tool select */}
          <div
            style={{
              background: "#141414",
              border: "1px solid #2a2a2a",
              borderRadius: "8px",
              padding: "12px",
            }}
          >
            <div style={{ fontSize: "10px", color: "#666", marginBottom: "8px", letterSpacing: "1px" }}>
              TOOL
            </div>
            {["draw", "erase", "fill"].map((t) => (
              <button
                key={t}
                onClick={() => setTool(t)}
                style={{
                  display: "block",
                  width: "100%",
                  padding: "6px 10px",
                  marginBottom: "4px",
                  background: tool === t ? "#00ff8822" : "transparent",
                  border: tool === t ? "1px solid #00ff88" : "1px solid #333",
                  borderRadius: "4px",
                  color: tool === t ? "#00ff88" : "#888",
                  cursor: "pointer",
                  fontSize: "12px",
                  textAlign: "left",
                  fontFamily: "inherit",
                }}
              >
                {t === "draw" ? "✏ Draw" : t === "erase" ? "◻ Erase" : "◉ Fill"}
              </button>
            ))}
          </div>

          {/* Character palette */}
          <div
            style={{
              background: "#141414",
              border: "1px solid #2a2a2a",
              borderRadius: "8px",
              padding: "12px",
            }}
          >
            <div style={{ fontSize: "10px", color: "#666", marginBottom: "8px", letterSpacing: "1px" }}>
              CHARACTER
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(4, 1fr)",
                gap: "3px",
              }}
            >
              {CHAR_PALETTE.map((ch) => (
                <button
                  key={ch}
                  onClick={() => {
                    setSelectedChar(ch);
                    setTool("draw");
                  }}
                  style={{
                    width: "28px",
                    height: "28px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: selectedChar === ch && tool === "draw" ? "#00ff8833" : "#1a1a1a",
                    border:
                      selectedChar === ch && tool === "draw"
                        ? "1px solid #00ff88"
                        : "1px solid #333",
                    borderRadius: "3px",
                    color: selectedChar === ch ? "#00ff88" : "#ccc",
                    cursor: "pointer",
                    fontSize: "14px",
                    fontFamily: "inherit",
                    padding: 0,
                  }}
                >
                  {ch === " " ? "⌴" : ch}
                </button>
              ))}
            </div>
            <div style={{ marginTop: "8px" }}>
              <input
                type="text"
                maxLength={1}
                placeholder="custom"
                style={{
                  width: "100%",
                  padding: "4px 8px",
                  background: "#1a1a1a",
                  border: "1px solid #333",
                  borderRadius: "4px",
                  color: "#e0e0e0",
                  fontSize: "12px",
                  fontFamily: "inherit",
                  boxSizing: "border-box",
                }}
                onChange={(e) => {
                  if (e.target.value) {
                    setSelectedChar(e.target.value);
                    setTool("draw");
                  }
                }}
              />
            </div>
          </div>

          {/* Frame actions */}
          <div
            style={{
              background: "#141414",
              border: "1px solid #2a2a2a",
              borderRadius: "8px",
              padding: "12px",
            }}
          >
            <div style={{ fontSize: "10px", color: "#666", marginBottom: "8px", letterSpacing: "1px" }}>
              FRAME
            </div>
            {[
              { label: "Clear", fn: clearFrame },
              { label: "Copy Frame", fn: copyFrameBuffer },
              { label: "Paste Frame", fn: pasteFrameBuffer },
            ].map(({ label, fn }) => (
              <button
                key={label}
                onClick={fn}
                style={{
                  display: "block",
                  width: "100%",
                  padding: "5px 10px",
                  marginBottom: "4px",
                  background: "transparent",
                  border: "1px solid #333",
                  borderRadius: "4px",
                  color: "#888",
                  cursor: "pointer",
                  fontSize: "11px",
                  textAlign: "left",
                  fontFamily: "inherit",
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Center - Grid */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "12px" }}>
          {/* Byte counter */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              fontSize: "12px",
            }}
          >
            <span style={{ color: "#666" }}>
              Frame {currentFrame + 1}/{frames.length}
            </span>
            <span
              style={{
                color: byteCount > MAX_BYTES ? "#ff4444" : byteCount > 180 ? "#ffaa00" : "#00ff88",
                fontWeight: 600,
              }}
            >
              {byteCount}/{MAX_BYTES} bytes
            </span>
            {byteCount > MAX_BYTES && (
              <span style={{ color: "#ff4444", fontSize: "11px" }}>⚠ TOO LARGE</span>
            )}
          </div>

          {/* Drawing grid */}
          <div
            ref={gridRef}
            style={{
              display: "inline-grid",
              gridTemplateColumns: `repeat(${COLS}, 28px)`,
              gridTemplateRows: `repeat(${ROWS}, 28px)`,
              gap: "1px",
              background: "#1e1e1e",
              border: "2px solid #00ff8844",
              borderRadius: "4px",
              padding: "2px",
            }}
          >
            {frame.map((row, r) =>
              row.map((ch, c) => (
                <div
                  key={`${r}-${c}`}
                  onMouseDown={() => handleMouseDown(r, c)}
                  onMouseEnter={() => handleMouseEnter(r, c)}
                  style={{
                    width: "28px",
                    height: "28px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "16px",
                    background: ch !== "." ? "#00ff8810" : "#0d0d0d",
                    color: ch !== "." ? "#00ff88" : "#2a2a2a",
                    cursor: "crosshair",
                    transition: "background 0.05s",
                    lineHeight: 1,
                  }}
                >
                  {ch}
                </div>
              ))
            )}
          </div>

          {/* Timeline */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              flexWrap: "wrap",
              justifyContent: "center",
              maxWidth: `${COLS * 29 + 4}px`,
            }}
          >
            {frames.map((_, i) => (
              <button
                key={i}
                onClick={() => {
                  setIsPlaying(false);
                  setCurrentFrame(i);
                }}
                style={{
                  width: "32px",
                  height: "24px",
                  background: i === currentFrame ? "#00ff8833" : "#1a1a1a",
                  border: i === currentFrame ? "1px solid #00ff88" : "1px solid #333",
                  borderRadius: "3px",
                  color: i === currentFrame ? "#00ff88" : "#666",
                  cursor: "pointer",
                  fontSize: "10px",
                  fontFamily: "inherit",
                }}
              >
                {i + 1}
              </button>
            ))}
            <button
              onClick={addFrame}
              title="Duplicate current frame"
              style={{
                width: "32px",
                height: "24px",
                background: "#1a1a1a",
                border: "1px solid #333",
                borderRadius: "3px",
                color: "#00ff88",
                cursor: "pointer",
                fontSize: "14px",
                fontFamily: "inherit",
              }}
            >
              +
            </button>
            <button
              onClick={addBlankFrame}
              title="Add blank frame"
              style={{
                width: "32px",
                height: "24px",
                background: "#1a1a1a",
                border: "1px solid #333",
                borderRadius: "3px",
                color: "#888",
                cursor: "pointer",
                fontSize: "10px",
                fontFamily: "inherit",
              }}
            >
              +◻
            </button>
            {frames.length > 1 && (
              <button
                onClick={deleteFrame}
                title="Delete current frame"
                style={{
                  width: "32px",
                  height: "24px",
                  background: "#1a1a1a",
                  border: "1px solid #442222",
                  borderRadius: "3px",
                  color: "#ff4444",
                  cursor: "pointer",
                  fontSize: "14px",
                  fontFamily: "inherit",
                }}
              >
                ×
              </button>
            )}
          </div>

          {/* Playback controls */}
          {frames.length > 1 && (
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <button
                onClick={() => setIsPlaying(!isPlaying)}
                style={{
                  padding: "8px 20px",
                  background: isPlaying ? "#ff444422" : "#00ff8822",
                  border: isPlaying ? "1px solid #ff4444" : "1px solid #00ff88",
                  borderRadius: "6px",
                  color: isPlaying ? "#ff4444" : "#00ff88",
                  cursor: "pointer",
                  fontSize: "13px",
                  fontFamily: "inherit",
                  fontWeight: 600,
                  letterSpacing: "1px",
                }}
              >
                {isPlaying ? "■ STOP" : "▶ PLAY"}
              </button>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <span style={{ fontSize: "11px", color: "#666" }}>FPS</span>
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={fps}
                  onChange={(e) => setFps(Number(e.target.value))}
                  style={{ width: "80px", accentColor: "#00ff88" }}
                />
                <span style={{ fontSize: "12px", color: "#00ff88", width: "20px" }}>{fps}</span>
              </div>
            </div>
          )}
        </div>

        {/* Right panel - Preview & Export */}
        <div style={{ display: "flex", flexDirection: "column", gap: "12px", minWidth: "220px" }}>
          {/* Live preview */}
          <div
            style={{
              background: "#141414",
              border: "1px solid #2a2a2a",
              borderRadius: "8px",
              padding: "12px",
            }}
          >
            <div style={{ fontSize: "10px", color: "#666", marginBottom: "8px", letterSpacing: "1px" }}>
              PREVIEW (AS SENT)
            </div>
            <pre
              style={{
                fontFamily: "'JetBrains Mono', 'Courier New', monospace",
                fontSize: "10px",
                lineHeight: "12px",
                color: "#00ff88",
                background: "#0a0a0a",
                padding: "8px",
                borderRadius: "4px",
                margin: 0,
                whiteSpace: "pre",
                overflow: "hidden",
                border: "1px solid #1a1a1a",
              }}
            >
              {frameToString(frame)}
            </pre>
          </div>

          {/* Copy for Meshtastic */}
          <button
            onClick={copyFrameToClipboard}
            style={{
              padding: "10px",
              background: "#00ff8822",
              border: "1px solid #00ff88",
              borderRadius: "6px",
              color: "#00ff88",
              cursor: "pointer",
              fontSize: "12px",
              fontFamily: "inherit",
              fontWeight: 600,
              letterSpacing: "1px",
              position: "relative",
            }}
          >
            {showCopyToast ? "✓ COPIED!" : "COPY FRAME TO CLIPBOARD"}
          </button>

          {/* Export all frames */}
          <button
            onClick={() => setShowExport(!showExport)}
            style={{
              padding: "10px",
              background: "transparent",
              border: "1px solid #333",
              borderRadius: "6px",
              color: "#888",
              cursor: "pointer",
              fontSize: "12px",
              fontFamily: "inherit",
              letterSpacing: "1px",
            }}
          >
            {showExport ? "HIDE EXPORT" : "EXPORT ALL FRAMES"}
          </button>

          {showExport && (
            <div
              style={{
                background: "#141414",
                border: "1px solid #2a2a2a",
                borderRadius: "8px",
                padding: "12px",
                maxHeight: "300px",
                overflowY: "auto",
              }}
            >
              <div style={{ fontSize: "10px", color: "#666", marginBottom: "8px", letterSpacing: "1px" }}>
                PASTE EACH INTO MESHTASTIC IN ORDER
              </div>
              {frames.map((f, i) => (
                <div key={i} style={{ marginBottom: "12px" }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "4px",
                    }}
                  >
                    <span style={{ fontSize: "10px", color: "#00ff88" }}>
                      Frame {i + 1}
                    </span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(frameToString(f));
                      }}
                      style={{
                        padding: "2px 8px",
                        background: "transparent",
                        border: "1px solid #333",
                        borderRadius: "3px",
                        color: "#666",
                        cursor: "pointer",
                        fontSize: "10px",
                        fontFamily: "inherit",
                      }}
                    >
                      copy
                    </button>
                  </div>
                  <pre
                    style={{
                      fontFamily: "inherit",
                      fontSize: "8px",
                      lineHeight: "9px",
                      color: "#555",
                      background: "#0a0a0a",
                      padding: "6px",
                      borderRadius: "3px",
                      margin: 0,
                      whiteSpace: "pre",
                      border: "1px solid #1a1a1a",
                    }}
                  >
                    {frameToString(f)}
                  </pre>
                </div>
              ))}
            </div>
          )}

          {/* Import frame from text */}
          <div
            style={{
              background: "#141414",
              border: "1px solid #2a2a2a",
              borderRadius: "8px",
              padding: "12px",
            }}
          >
            <div style={{ fontSize: "10px", color: "#666", marginBottom: "8px", letterSpacing: "1px" }}>
              IMPORT TEXT
            </div>
            <textarea
              placeholder={`Paste ${COLS}x${ROWS} text here...`}
              rows={4}
              style={{
                width: "100%",
                padding: "6px",
                background: "#0a0a0a",
                border: "1px solid #333",
                borderRadius: "4px",
                color: "#e0e0e0",
                fontSize: "10px",
                fontFamily: "inherit",
                resize: "vertical",
                boxSizing: "border-box",
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && e.metaKey) {
                  const imported = stringToFrame(e.target.value);
                  setFrames((prev) => {
                    const next = [...prev];
                    next[currentFrame] = imported;
                    return next;
                  });
                  e.target.value = "";
                }
              }}
            />
            <div style={{ fontSize: "9px", color: "#444", marginTop: "4px" }}>
              ⌘+Enter to import into current frame
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
