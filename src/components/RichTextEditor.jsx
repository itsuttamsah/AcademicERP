import React, { useState, useRef, useEffect } from 'react';
import {
  Wand2, Bold, Underline, Eraser, List, ListOrdered,
  AlignLeft, AlignCenter, AlignRight, AlignJustify,
  Table, Link, Image, Video, Maximize2, Minimize2, Code, HelpCircle,
} from 'lucide-react';
import './RichTextEditor.css';

const FONTS = [
  'IBM Plex Sans',
  'Inter',
  'Roboto',
  'Arial',
  'Times New Roman',
  'Courier New',
  'Georgia',
];

const RichTextEditor = ({ value = '', onChange, placeholder = 'Write content here...' }) => {
  const editorRef = useRef(null);
  const [isCodeView, setIsCodeView] = useState(false);
  const [htmlContent, setHtmlContent] = useState(value || '');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedFont, setSelectedFont] = useState('IBM Plex Sans');
  const [textColor, setTextColor] = useState('#000000');

  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== value) {
      editorRef.current.innerHTML = value || '';
      setHtmlContent(value || '');
    }
  }, [value]);

  const handleInput = () => {
    if (editorRef.current) {
      const content = editorRef.current.innerHTML;
      setHtmlContent(content);
      if (onChange) onChange(content);
    }
  };

  const handleCodeChange = (e) => {
    const content = e.target.value;
    setHtmlContent(content);
    if (editorRef.current) {
      editorRef.current.innerHTML = content;
    }
    if (onChange) onChange(content);
  };

  const execCmd = (command, value = null) => {
    document.execCommand(command, false, value);
    if (editorRef.current) {
      editorRef.current.focus();
      handleInput();
    }
  };

  const handleFontChange = (e) => {
    const font = e.target.value;
    setSelectedFont(font);
    execCmd('fontName', font);
  };

  const handleColorChange = (e) => {
    const color = e.target.value;
    setTextColor(color);
    execCmd('foreColor', color);
  };

  const handleFormatPreset = (e) => {
    const val = e.target.value;
    if (!val) return;
    execCmd('formatBlock', val);
    e.target.value = '';
  };

  const handleInsertTable = () => {
    const tableHTML = `
      <table style="width: 100%; border-collapse: collapse; margin: 10px 0;">
        <thead>
          <tr>
            <th style="border: 1px solid #cbd5e1; padding: 8px; background: #f8fafc;">Header 1</th>
            <th style="border: 1px solid #cbd5e1; padding: 8px; background: #f8fafc;">Header 2</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="border: 1px solid #cbd5e1; padding: 8px;">Cell 1</td>
            <td style="border: 1px solid #cbd5e1; padding: 8px;">Cell 2</td>
          </tr>
        </tbody>
      </table>
      <p></p>
    `;
    execCmd('insertHTML', tableHTML);
  };

  const handleInsertLink = () => {
    const url = prompt('Enter link URL:', 'https://');
    if (url) {
      execCmd('createLink', url);
    }
  };

  const handleInsertImage = () => {
    const url = prompt('Enter Image URL:', 'https://');
    if (url) {
      execCmd('insertImage', url);
    }
  };

  const handleInsertVideo = () => {
    const url = prompt('Enter Video Embed / YouTube URL:', 'https://www.youtube.com/embed/');
    if (url) {
      const iframeHTML = `<iframe width="560" height="315" src="${url}" frameborder="0" allowfullscreen style="max-width: 100%; margin: 10px 0;"></iframe><p></p>`;
      execCmd('insertHTML', iframeHTML);
    }
  };

  const handleHelp = () => {
    alert('Rich Text Editor Shortcuts:\n- Bold: Ctrl+B\n- Underline: Ctrl+U\n- Select text and choose font/color\n- Switch to </> code view to edit raw HTML');
  };

  return (
    <div className={`rte-container ${isFullscreen ? 'fullscreen' : ''}`}>
      <div className="rte-toolbar">
        {/* ── Row 1: format, text style, font, color, lists ────────────── */}
        <div className="rte-toolbar-row">
          <button className="rte-btn" title="Presets" type="button">
            <Wand2 size={14} />
          </button>
          <select className="rte-select rte-format-select" onChange={handleFormatPreset} defaultValue="">
            <option value="" disabled>Format</option>
            <option value="p">Paragraph</option>
            <option value="h1">Heading 1</option>
            <option value="h2">Heading 2</option>
            <option value="h3">Heading 3</option>
            <option value="blockquote">Quote</option>
          </select>

          <span className="rte-divider" />

          <div className="rte-btn-group">
            <button className="rte-btn" type="button" title="Bold" onClick={() => execCmd('bold')}>
              <Bold size={14} />
            </button>
            <button className="rte-btn" type="button" title="Underline" onClick={() => execCmd('underline')}>
              <Underline size={14} />
            </button>
            <button className="rte-btn" type="button" title="Clear Formatting" onClick={() => execCmd('removeFormat')}>
              <Eraser size={14} />
            </button>
          </div>

          <span className="rte-divider" />

          <select className="rte-select rte-font-select" value={selectedFont} onChange={handleFontChange}>
            {FONTS.map(f => <option key={f} value={f}>{f}</option>)}
          </select>

          <span className="rte-divider" />

          <div className="rte-color-picker" title="Text Color">
            <div className="rte-color-swatch">
              <span className="rte-color-swatch-letter">A</span>
              <span className="rte-color-swatch-bar" style={{ background: textColor }} />
            </div>
            <input type="color" className="rte-color-input" value={textColor} onChange={handleColorChange} />
          </div>

          <span className="rte-divider" />

          <div className="rte-btn-group">
            <button className="rte-btn" type="button" title="Bullet List" onClick={() => execCmd('insertUnorderedList')}>
              <List size={14} />
            </button>
            <button className="rte-btn" type="button" title="Numbered List" onClick={() => execCmd('insertOrderedList')}>
              <ListOrdered size={14} />
            </button>
          </div>
        </div>

        {/* ── Row 2: alignment, insert, utilities (right-aligned) ──────── */}
        <div className="rte-toolbar-row">
          <div className="rte-btn-group">
            <button className="rte-btn" type="button" title="Align Left" onClick={() => execCmd('justifyLeft')}>
              <AlignLeft size={14} />
            </button>
            <button className="rte-btn" type="button" title="Align Center" onClick={() => execCmd('justifyCenter')}>
              <AlignCenter size={14} />
            </button>
            <button className="rte-btn" type="button" title="Align Right" onClick={() => execCmd('justifyRight')}>
              <AlignRight size={14} />
            </button>
            <button className="rte-btn" type="button" title="Justify" onClick={() => execCmd('justifyFull')}>
              <AlignJustify size={14} />
            </button>
          </div>

          <span className="rte-divider" />

          <div className="rte-btn-group">
            <button className="rte-btn" type="button" title="Insert Table" onClick={handleInsertTable}>
              <Table size={14} />
            </button>
            <button className="rte-btn" type="button" title="Insert Link" onClick={handleInsertLink}>
              <Link size={14} />
            </button>
            <button className="rte-btn" type="button" title="Insert Image URL" onClick={handleInsertImage}>
              <Image size={14} />
            </button>
            <button className="rte-btn" type="button" title="Insert Video URL" onClick={handleInsertVideo}>
              <Video size={14} />
            </button>
          </div>

          <div className="rte-toolbar-spacer" />

          <div className="rte-btn-group">
            <button
              className={`rte-btn ${isFullscreen ? 'active' : ''}`}
              type="button"
              title="Full Screen"
              onClick={() => setIsFullscreen(!isFullscreen)}
            >
              {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
            <button
              className={`rte-btn ${isCodeView ? 'active' : ''}`}
              type="button"
              title="Source Code"
              onClick={() => setIsCodeView(!isCodeView)}
            >
              <Code size={14} />
            </button>
            <button className="rte-btn" type="button" title="Help" onClick={handleHelp}>
              <HelpCircle size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* ── Editor Body / Source Area ────────────────────────────────────── */}
      {isCodeView ? (
        <textarea
          className="rte-code-area"
          value={htmlContent}
          onChange={handleCodeChange}
          placeholder="Enter raw HTML content here..."
        />
      ) : (
        <div
          ref={editorRef}
          className="rte-editor-body"
          contentEditable
          onInput={handleInput}
          suppressContentEditableWarning
          data-placeholder={placeholder}
        />
      )}

      <div className="rte-footer">
        <span>Rich Text Format (HTML)</span>
        <span>{isFullscreen ? 'Full Screen Mode' : ''}</span>
      </div>
    </div>
  );
};

export default RichTextEditor;
