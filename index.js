// === GLOBAL STATE ===
let monacoEditor;
let pendingAction = null;
let isDarkTheme = localStorage.getItem("theme") === "dark" || false;

// Bottom Ruler State
let bottomRulerElements = {
  bottomRuler: null,
  rulerMarks: null,
  rulerIndicator: null,
  resizerIndicator: null,
  snapPoints: [],
  centerMarker: null,
};
let isRulerActive = false;

// Magnetic Snap Settings
let magneticSettings = {
  enabled: true,
  snapDistance: 15, // pixels
  snapInterval: 50, // snap every 50px
  majorSnapInterval: 200, // major snap points every 200px
};

// === INITIALIZATION ===
document.addEventListener("DOMContentLoaded", function () {
  console.log("🚀 Generator Grafik - Inicjalizacja...");

  initializeToastStyles(); // Inject Toast CSS
  initializeTheme();
  initializeGraphicsMode();
  initializeResizer();
  initializeBottomRuler();
  initializeAutoSave(); // Initialize Auto-save

  console.log("✅ Generator Grafik gotowy do użycia!");
});

// === RESIZABLE LAYOUT ===
function initializeResizer() {
  const resizer = document.getElementById("resizer");
  const layout = document.querySelector(".main-layout");
  const editorPanel = document.getElementById("editor-panel");
  const previewPanel = document.getElementById("preview-panel");

  if (!resizer || !layout || !editorPanel || !previewPanel) return;

  let isResizing = false;

  resizer.addEventListener("mousedown", (e) => {
    e.preventDefault();
    isResizing = true;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    // Add active class to keep resizer highlighted
    resizer.classList.add("active");
    document.body.classList.add("resizing");

    // Show ruler during resizing
    showRulerForResizing();

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  });

  function onMouseMove(e) {
    if (!isResizing) return;

    const containerRect = layout.getBoundingClientRect();

    // Handle vertical vs horizontal resizing
    if (window.innerWidth > 768) {
      let leftPanelWidth = e.clientX - containerRect.left;

      // Apply magnetic snapping
      if (magneticSettings.enabled) {
        const snappedPosition = getSnappedPosition(e.clientX);
        if (snappedPosition !== null) {
          leftPanelWidth = snappedPosition - containerRect.left;
          highlightSnapPoint(snappedPosition);
        } else {
          clearSnapPointHighlights();
        }
      }

      if (leftPanelWidth < 350 || containerRect.width - leftPanelWidth < 350) {
        return;
      }
      layout.style.gridTemplateColumns = `${leftPanelWidth}px 8px 1fr`;

      // Update resizer position on ruler - always follow the actual resizer position
      const actualResizerPosition = containerRect.left + leftPanelWidth + 2.5; // +2.5 for resizer center
      // Use requestAnimationFrame for 60fps smooth updates
      requestAnimationFrame(() => {
        updateResizerPositionOnRuler(actualResizerPosition);
      });
    } else {
      const topPanelHeight = e.clientY - containerRect.top;
      if (topPanelHeight < 300 || containerRect.height - topPanelHeight < 300) {
        return;
      }
      layout.style.gridTemplateRows = `${topPanelHeight}px 8px 1fr`;
    }
  }

  function onMouseUp() {
    isResizing = false;
    document.body.style.cursor = "";
    document.body.style.userSelect = "";

    // Remove active class from resizer
    resizer.classList.remove("active");
    document.body.classList.remove("resizing");

    // Hide ruler immediately after resizing
    hideRulerAfterResizing();

    document.removeEventListener("mousemove", onMouseMove);
    document.removeEventListener("mouseup", onMouseUp);
  }
}

// === BOTTOM RULER FUNCTIONALITY ===
function initializeBottomRuler() {
  bottomRulerElements.bottomRuler = document.getElementById("bottom-ruler");
  bottomRulerElements.rulerMarks = document.getElementById("ruler-marks");
  bottomRulerElements.rulerIndicator =
    document.getElementById("ruler-indicator");

  if (
    !bottomRulerElements.bottomRuler ||
    !bottomRulerElements.rulerMarks ||
    !bottomRulerElements.rulerIndicator
  ) {
    console.warn("Bottom ruler elements not found");
    return;
  }

  // Initialize ruler marks
  generateRulerMarks();

  // Add mouse tracking
  document.addEventListener("mousemove", updateRulerIndicator);

  // Add keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.key === "r") {
      e.preventDefault();
      toggleBottomRuler();
    }
    if (e.ctrlKey && e.key === "m") {
      e.preventDefault();
      toggleMagneticSnap();
    }
    if (e.ctrlKey && e.key === "c") {
      e.preventDefault();
      centerResizer();
    }
  });

  console.log("✅ Bottom Ruler initialized");
}

function generateRulerMarks() {
  if (!bottomRulerElements.rulerMarks) return;

  bottomRulerElements.rulerMarks.innerHTML = "";
  const screenWidth = window.innerWidth;

  // Generate marks every 50px with major marks every 200px
  for (let i = 0; i <= screenWidth; i += 50) {
    const mark = document.createElement("div");
    mark.className = "ruler-mark";

    const isMajor = i % 200 === 0;
    if (isMajor) {
      mark.classList.add("major");

      // Add label for major marks
      const label = document.createElement("div");
      label.className = "ruler-label";
      label.textContent = `${i}px`;
      mark.appendChild(label);
    } else {
      mark.classList.add("minor");
    }

    mark.style.left = `${i}px`;
    bottomRulerElements.rulerMarks.appendChild(mark);
  }
}

function updateRulerIndicator(e) {
  if (!isRulerActive || !bottomRulerElements.rulerIndicator) return;

  const x = e.clientX;
  const screenWidth = window.innerWidth;
  const percentage = ((x / screenWidth) * 100).toFixed(1);

  bottomRulerElements.rulerIndicator.style.left = `${x}px`;
  bottomRulerElements.rulerIndicator.setAttribute(
    "data-percentage",
    `${x}px (${percentage}%)`,
  );
}

function toggleBottomRuler() {
  if (!bottomRulerElements.bottomRuler) return;

  isRulerActive = !isRulerActive;

  if (isRulerActive) {
    bottomRulerElements.bottomRuler.classList.remove("hiding");
    bottomRulerElements.bottomRuler.classList.add("active");
    // Regenerate marks in case window was resized
    generateRulerMarks();
    generateSnapPoints();
  } else {
    // Add hiding animation
    bottomRulerElements.bottomRuler.classList.add("hiding");
    bottomRulerElements.bottomRuler.classList.remove("active");
    setTimeout(() => {
      if (bottomRulerElements.bottomRuler && !isRulerActive) {
        bottomRulerElements.bottomRuler.classList.remove("hiding");
      }
    }, 100); // Match animation duration
    clearSnapPoints();
  }

  console.log(`Bottom Ruler ${isRulerActive ? "activated" : "deactivated"}`);
}

// Regenerate ruler marks on window resize
window.addEventListener("resize", () => {
  if (isRulerActive) {
    generateRulerMarks();
    generateSnapPoints();
    // Sync resizer indicator position after resize
    syncResizerIndicatorWithLayout();
  }
});

// === RULER INTEGRATION WITH RESIZER ===
let wasRulerActiveBeforeResize = false;

function showRulerForResizing() {
  if (!bottomRulerElements.bottomRuler) return;

  // Remember if ruler was already active
  wasRulerActiveBeforeResize = isRulerActive;

  if (!isRulerActive) {
    isRulerActive = true;
    bottomRulerElements.bottomRuler.classList.add("active");
    generateRulerMarks();
    generateSnapPoints(); // Add snap points when ruler is activated
    console.log("🎯 Ruler activated for resizing");
  }

  // Create resizer indicator on ruler
  createResizerIndicator();
}

function hideRulerAfterResizing() {
  if (!bottomRulerElements.bottomRuler) return;

  // Clear snap point highlights
  clearSnapPointHighlights();

  // Only hide if ruler wasn't active before resizing
  if (!wasRulerActiveBeforeResize && isRulerActive) {
    setTimeout(() => {
      isRulerActive = false;
      // Remove resizer indicator when hiding ruler
      removeResizerIndicator();
      // Add hiding animation
      bottomRulerElements.bottomRuler.classList.add("hiding");
      bottomRulerElements.bottomRuler.classList.remove("active");
      setTimeout(() => {
        if (bottomRulerElements.bottomRuler && !isRulerActive) {
          bottomRulerElements.bottomRuler.classList.remove("hiding");
        }
      }, 100); // Match animation duration
      clearSnapPoints(); // Clear snap points when hiding ruler
      console.log("🎯 Ruler deactivated after resizing");
    }, 0); // Hide after 1.5 seconds
  }
}

function createResizerIndicator() {
  if (!bottomRulerElements.rulerMarks) return;

  // Remove existing resizer indicator
  removeResizerIndicator();

  // Create new resizer indicator
  const resizerIndicator = document.createElement("div");
  resizerIndicator.className = "ruler-resizer-indicator";
  resizerIndicator.id = "ruler-resizer-indicator";

  bottomRulerElements.rulerMarks.appendChild(resizerIndicator);
  bottomRulerElements.resizerIndicator = resizerIndicator;

  // Sync initial position with current layout
  syncResizerIndicatorWithLayout();
}

function removeResizerIndicator() {
  if (bottomRulerElements.resizerIndicator) {
    bottomRulerElements.resizerIndicator.remove();
    bottomRulerElements.resizerIndicator = null;
  }
}

function updateResizerPositionOnRuler(clientX) {
  if (!bottomRulerElements.resizerIndicator) return;

  // Use transform for better performance and smoother animation
  bottomRulerElements.resizerIndicator.style.transform = `translateX(${clientX}px)`;
  bottomRulerElements.resizerIndicator.style.left = "0px";
}

function syncResizerIndicatorWithLayout() {
  if (!bottomRulerElements.resizerIndicator || !isRulerActive) return;

  const layout = document.querySelector(".main-layout");
  if (!layout) return;

  // Get current grid template columns to find resizer position
  const gridColumns = layout.style.gridTemplateColumns;
  if (gridColumns) {
    const match = gridColumns.match(/(\d+(?:\.\d+)?)px/);
    if (match) {
      const leftPanelWidth = parseFloat(match[1]);
      const containerRect = layout.getBoundingClientRect();
      const actualResizerPosition = containerRect.left + leftPanelWidth + 2.5; // +2.5 for resizer center
      // Use requestAnimationFrame for smoother updates
      requestAnimationFrame(() => {
        updateResizerPositionOnRuler(actualResizerPosition);
      });
    }
  }
}

// === MAGNETIC SNAP FUNCTIONALITY ===
function generateSnapPoints() {
  if (!bottomRulerElements.rulerMarks) return;

  // Clear existing snap points
  clearSnapPoints();

  const screenWidth = window.innerWidth;

  // Generate snap points based on intervals
  for (let i = 0; i <= screenWidth; i += magneticSettings.snapInterval) {
    const snapPoint = document.createElement("div");
    snapPoint.className = "ruler-snap-point";
    snapPoint.style.left = `${i}px`;
    snapPoint.dataset.position = i;

    // Mark major snap points
    if (i % magneticSettings.majorSnapInterval === 0) {
      snapPoint.classList.add("major-snap");
    }

    bottomRulerElements.rulerMarks.appendChild(snapPoint);
    bottomRulerElements.snapPoints.push(snapPoint);
  }

  // Generate center marker
  generateCenterMarker();
}

function clearSnapPoints() {
  bottomRulerElements.snapPoints.forEach((point) => point.remove());
  bottomRulerElements.snapPoints = [];

  // Also clear center marker
  clearCenterMarker();
}

function generateCenterMarker() {
  if (!bottomRulerElements.rulerMarks) return;

  // Clear existing center marker
  clearCenterMarker();

  const screenWidth = window.innerWidth;
  const centerPosition = screenWidth / 2;

  const centerMarker = document.createElement("div");
  centerMarker.className = "ruler-center-marker";
  centerMarker.id = "ruler-center-marker";
  centerMarker.style.left = `${centerPosition}px`;
  centerMarker.dataset.position = centerPosition;

  bottomRulerElements.rulerMarks.appendChild(centerMarker);
  bottomRulerElements.centerMarker = centerMarker;

  console.log(`🎯 Center marker created at ${centerPosition}px`);
}

function clearCenterMarker() {
  if (bottomRulerElements.centerMarker) {
    bottomRulerElements.centerMarker.remove();
    bottomRulerElements.centerMarker = null;
  }
}

function getSnappedPosition(clientX) {
  if (!magneticSettings.enabled) return null;

  // Find the nearest snap point
  let nearestSnapPosition = null;
  let minDistance = magneticSettings.snapDistance + 1;

  // Check center position first (higher priority)
  const centerPosition = window.innerWidth / 2;
  const centerDistance = Math.abs(clientX - centerPosition);
  if (centerDistance < magneticSettings.snapDistance * 1.5) {
    // Larger snap area for center
    nearestSnapPosition = centerPosition;
    minDistance = centerDistance;
  }

  // Check regular snap points
  for (let i = 0; i <= window.innerWidth; i += magneticSettings.snapInterval) {
    const distance = Math.abs(clientX - i);
    if (distance < magneticSettings.snapDistance && distance < minDistance) {
      minDistance = distance;
      nearestSnapPosition = i;
    }
  }

  return nearestSnapPosition;
}

function highlightSnapPoint(position) {
  // Clear previous highlights
  clearSnapPointHighlights();

  // Check if it's the center position
  const centerPosition = window.innerWidth / 2;
  if (
    Math.abs(position - centerPosition) < 5 &&
    bottomRulerElements.centerMarker
  ) {
    // Simple highlight for center - just change opacity briefly
    bottomRulerElements.centerMarker.style.opacity = "1";
    setTimeout(() => {
      if (bottomRulerElements.centerMarker) {
        bottomRulerElements.centerMarker.style.opacity = "0.8";
      }
    }, 150);
    return;
  }

  // Find and highlight the snap point at this position
  const snapPoint = bottomRulerElements.snapPoints.find(
    (point) => parseInt(point.dataset.position) === position,
  );

  if (snapPoint) {
    snapPoint.classList.add("magnetic-active");
  }
}

function clearSnapPointHighlights() {
  bottomRulerElements.snapPoints.forEach((point) => {
    point.classList.remove("magnetic-active", "active");
  });
}

function toggleMagneticSnap() {
  magneticSettings.enabled = !magneticSettings.enabled;
  console.log(
    `🧲 Magnetic Snap ${magneticSettings.enabled ? "enabled" : "disabled"}`,
  );

  if (magneticSettings.enabled && isRulerActive) {
    generateSnapPoints();
  } else {
    clearSnapPointHighlights();
  }

  return magneticSettings.enabled;
}

function centerResizer() {
  const layout = document.querySelector(".main-layout");
  if (!layout) return;

  const centerPosition = window.innerWidth / 2;
  const containerRect = layout.getBoundingClientRect();
  const leftPanelWidth = centerPosition - containerRect.left;

  // Check minimum constraints
  if (leftPanelWidth < 350 || containerRect.width - leftPanelWidth < 350) {
    console.warn(
      "⚠️ Cannot center: would violate minimum panel width constraints",
    );
    return;
  }

  // Apply centered layout
  layout.style.gridTemplateColumns = `${leftPanelWidth}px 5px 1fr`;

  // Show ruler if not active and highlight center
  if (!isRulerActive) {
    showRulerForResizing();
    setTimeout(() => {
      if (!wasRulerActiveBeforeResize) {
        hideRulerAfterResizing();
      }
    }, 1000);
  }

  // Sync resizer indicator position after centering
  syncResizerIndicatorWithLayout();

  // Highlight center marker
  if (bottomRulerElements.centerMarker) {
    highlightSnapPoint(centerPosition);
  }

  console.log(`🎯 Resizer centered at ${centerPosition}px`);
}

// === THEME MANAGEMENT ===
function initializeTheme() {
  const themeToggle = document.getElementById("theme-toggle");
  const sunIcon = document.getElementById("sunIcon");
  const moonIcon = document.getElementById("moonIcon");

  applyTheme(isDarkTheme);

  themeToggle.addEventListener("click", function () {
    document.documentElement.classList.add("theme-switching");
    isDarkTheme = !isDarkTheme;
    localStorage.setItem("theme", isDarkTheme ? "dark" : "light");
    applyTheme(isDarkTheme);
    window.getComputedStyle(document.documentElement).cssText;
    setTimeout(() => {
      document.documentElement.classList.remove("theme-switching");
    }, 50);
  });

  function applyTheme(dark) {
    const root = document.documentElement;
    if (dark) {
      root.setAttribute("theme", "dark");
    } else {
      root.removeAttribute("theme");
    }
    sunIcon.style.display = dark ? "none" : "inline-block";
    moonIcon.style.display = dark ? "inline-block" : "none";

    // Update Monaco Editor theme
    if (monacoEditor && monaco) {
      monaco.editor.setTheme(dark ? "terminal-dark" : "terminal-light");
    }
  }
}

// === GRAPHICS MODE ===
function initializeGraphicsMode() {
  // Initialize Monaco Editor
  require.config({
    paths: { vs: "https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs" },
  });
  require(["vs/editor/editor.main"], function () {
    if (typeof defineMonacoThemes === "function") defineMonacoThemes();
    const initialTheme = isDarkTheme ? "terminal-dark" : "terminal-light";

    monacoEditor = monaco.editor.create(
      document.getElementById("editor-container"),
      {
        value:
          loadContent() ||
          `# 🎯 Generator Grafik - Monaco Editor

## Zaawansowane funkcje
- **Monaco Editor** - Profesjonalny edytor kodu z syntax highlighting
- **Rich Toolbar** - 25+ przycisków formatowania z Font Awesome icons
- **Smart Modals** - Ikony, obrazy, inteligentne formatowanie
- **Live Preview** - Podgląd na żywo z kolorowymi elementami

## ✨ Przykład formatowania

## Tekst z ikonami
✅ **Sukces** - zadanie ukończone
⏳ **W trakcie** - prace w realizacji  
❌ **Błąd** - wymaga naprawy
🔥 **Priorytet** - ważne zadanie

## Kolorowe kroki
[#1] Analiza wymagań | Przeanalizuj wszystkie wymagania projektu
[#2] Projektowanie | Stwórz mockupy i wireframes  
[#3] Implementacja | Napisz kod według specyfikacji
[#4] Testowanie | Przetestuj wszystkie funkcjonalności

[INFO] Używaj zaawansowanego toolbara do szybkiego formatowania!

## Przykład obrazu
![Demo](https://picsum.photos/seed/monaco/600/300)

**Inteligentne funkcje:**
- **Magic Wand** <i class="fa-solid fa-magic-wand-sparkles"></i> - automatyczne formatowanie tekstu
- **Icons Picker** <i class="fa-solid fa-icons"></i> - Font Awesome + Unicode icons
- **Smart Images** <i class="fa-solid fa-image"></i> - z live preview i walidacją
- **Word Counter** - live counting w prawym dolnym rogu

**Link do dokumentacji:** [Monaco Editor](https://microsoft.github.io/monaco-editor/)

---

*Stwórz profesjonalne grafiki z Monaco Editor! 🚀*`,
        language: "markdown",
        theme: initialTheme,
        automaticLayout: true,
        wordWrap: "on",
        minimap: { enabled: false },
        lineNumbers: "off",
        folding: true,
        foldingStrategy: "auto",
        showFoldingControls: "always",
        lineDecorationsWidth: 20,
        lineNumbersMinChars: 0,
      },
    );

    // Live preview with debounce
    let debounceTimer;
    monacoEditor.onDidChangeModelContent(() => {
      // Show saving status immediately
      const statusEl = document.getElementById("save-status");
      if (statusEl) {
        statusEl.textContent = "Zapisywanie...";
        statusEl.style.opacity = "1";
      }

      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        updatePreview();
        updateWordCounter();
        saveContent();
      }, 300);
    });

    // Register custom folding provider for long base64 image lines
    monaco.languages.registerFoldingRangeProvider("markdown", {
      provideFoldingRanges: function (model, context, token) {
        const ranges = [];
        const lines = model.getLinesContent();

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          // Look for markdown images with long base64 URLs (over 100 characters)
          if (
            line.includes("![") &&
            line.includes("](data:image") &&
            line.length > 100
          ) {
            ranges.push({
              start: i + 1,
              end: i + 1,
              kind: monaco.languages.FoldingRangeKind.Region,
            });
          }
        }

        return ranges;
      },
    });

    // Initial update
    window.MonacoEditorSettings?.init(monacoEditor);
    updatePreview();
    updateWordCounter();
    createFormatLegend();
  });

  // Initialize event handlers
  const toolbar = document.querySelector(".toolbar");

  if (toolbar) {
    toolbar.addEventListener("click", (e) => {
      const button = e.target.closest("button");
      if (button && button.dataset.action) {
        handleToolbarAction(button);
      }
    });
  }
}

// === TOOLBAR ACTIONS ===
function handleToolbarAction(button) {
  if (!monacoEditor) return;

  const action = button.dataset.action;
  const value = button.dataset.value;
  const caseType = button.dataset.case;
  const selection = monacoEditor.getSelection();

  switch (action) {
    case "insert":
      monacoEditor.executeEdits("toolbar-action", [
        {
          range: selection,
          text: value,
          forceMoveMarkers: true,
        },
      ]);
      break;

    case "wrap":
      const selectedText = monacoEditor.getModel().getValueInRange(selection);
      let endTag = value;
      if (value.startsWith("<span")) endTag = "</span>";
      else if (value.startsWith("<div")) endTag = "</div>";
      else if (value.startsWith("<u>")) endTag = "</u>";
      const replacement = value + selectedText + endTag;
      monacoEditor.executeEdits("toolbar-action", [
        {
          range: selection,
          text: replacement,
          forceMoveMarkers: true,
        },
      ]);
      break;

    case "case":
      if (selection.isEmpty()) return;
      const text = monacoEditor.getModel().getValueInRange(selection);
      let newText = text;
      if (caseType === "upper") newText = text.toUpperCase();
      else if (caseType === "lower") newText = text.toLowerCase();
      else if (caseType === "capitalize")
        newText = text
          .toLowerCase()
          .replace(/(^|\s)\S/g, (L) => L.toUpperCase());
      monacoEditor.executeEdits("case-change", [
        {
          range: selection,
          text: newText,
          forceMoveMarkers: true,
        },
      ]);
      break;

    case "insert-table":
      insertTable();
      break;
    case "insert-link":
      insertLink();
      break;
    case "show-icons":
      showIconsModal();
      break;
    case "show-image":
      showImageModal();
      break;
    case "undo":
      monacoEditor.trigger("keyboard", "undo", null);
      break;
    case "redo":
      monacoEditor.trigger("keyboard", "redo", null);
      break;
    case "clear":
      pendingAction = () => {
        monacoEditor.setValue("");
        monacoEditor.focus();
        updateWordCounter();
      };
      showConfirmModal();
      return;
    case "format-text":
      showFormatModal();
      return;
    case "reverse-text":
      if (selection.isEmpty()) return;
      const textToReverse = monacoEditor.getModel().getValueInRange(selection);
      const reversedText = textToReverse.split("").reverse().join("");
      monacoEditor.executeEdits("reverse-text", [
        {
          range: selection,
          text: reversedText,
          forceMoveMarkers: true,
        },
      ]);
      break;
    case "remove-duplicates":
      if (selection.isEmpty()) {
        // Jeśli nic nie zaznaczono, pracuj na całym tekście
        const allText = monacoEditor.getValue();
        const lines = allText.split("\n");
        const uniqueLines = [...new Set(lines)];
        monacoEditor.setValue(uniqueLines.join("\n"));
      } else {
        const selectedText = monacoEditor.getModel().getValueInRange(selection);
        const lines = selectedText.split("\n");
        const uniqueLines = [...new Set(lines)];
        monacoEditor.executeEdits("remove-duplicates", [
          {
            range: selection,
            text: uniqueLines.join("\n"),
            forceMoveMarkers: true,
          },
        ]);
      }
      break;
    // case 'sort-lines': Usunięto tę opcję na żądanie – sortowanie linii przez toolbar już nie jest dostępne.
    case "advanced-transform":
      showAdvancedTransformModal();
      return;
  }

  monacoEditor.focus();
  updateWordCounter();
}

function updatePreview() {
  const preview = document.getElementById("preview");

  if (!monacoEditor || !preview) return;

  // Save scroll position
  const scrollTop = preview.scrollTop;

  const markdown = monacoEditor.getValue();
  const html = parseAdvancedMarkdown(markdown);
  preview.innerHTML = html;

  // Restore scroll position
  preview.scrollTop = scrollTop;
}

function parseAdvancedMarkdown(text) {
  let processedText = text
    // Basic formatting first
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, "<em>$1</em>")
    .replace(/<u>([^<]+)<\/u>/g, "<u>$1</u>")
    .replace(/~~([^~]+)~~/g, "<s>$1</s>")
    // Regular images (URLs) - must be before inline code
    .replace(
      /!\[([^\]]*)\]\(([^)]*)\)/g,
      '<img src="$2" alt="$1" class="content-image" loading="lazy" />',
    )
    // Links
    .replace(
      /\[([^\]]+)\]\(([^)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>',
    )
    // Inline code
    .replace(/`([^`]+)`/g, "<code>$1</code>");

  let html = '<div class="preview-content">';
  let listOpen = false;
  let orderedListOpen = false;
  let tableOpen = false;
  let isFirstTableRow = true;
  let blockquoteOpen = false;

  const lines = processedText.split("\n");

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmedLine = line.trim();

    // Close lists if needed
    const isListItem = trimmedLine.startsWith("- ");
    const isOrderedListItem = /^\d+\.\s/.test(trimmedLine);
    const isTableRow = trimmedLine.startsWith("|") && trimmedLine.endsWith("|");
    const isBlockquote = trimmedLine.startsWith("> ");

    // Handle list transitions
    if (isListItem && !listOpen) {
      if (orderedListOpen) {
        html += "</ol>";
        orderedListOpen = false;
      }
      html += "<ul>";
      listOpen = true;
    }
    if (isOrderedListItem && !orderedListOpen) {
      if (listOpen) {
        html += "</ul>";
        listOpen = false;
      }
      html += "<ol>";
      orderedListOpen = true;
    }
    if (!isListItem && listOpen) {
      html += "</ul>";
      listOpen = false;
    }
    if (!isOrderedListItem && orderedListOpen) {
      html += "</ol>";
      orderedListOpen = false;
    }

    // Handle table transitions
    if (isTableRow && !tableOpen) {
      html +=
        '<table style="width: 100%; border-collapse: collapse; margin: 1rem 0;"><tbody>';
      tableOpen = true;
      isFirstTableRow = true;
    }
    if (!isTableRow && tableOpen) {
      html += "</tbody></table>";
      tableOpen = false;
    }

    // Handle blockquote transitions
    if (isBlockquote && !blockquoteOpen) {
      html += "<blockquote>";
      blockquoteOpen = true;
    }
    if (!isBlockquote && blockquoteOpen) {
      html += "</blockquote>";
      blockquoteOpen = false;
    }

    // Skip empty lines except in special contexts
    if (
      trimmedLine === "" &&
      !listOpen &&
      !orderedListOpen &&
      !tableOpen &&
      !blockquoteOpen
    )
      continue;

    // Process different line types
    if (isListItem) {
      html += "<li>" + trimmedLine.substring(2) + "</li>";
    } else if (isOrderedListItem) {
      html += "<li>" + trimmedLine.replace(/^\d+\.\s/, "") + "</li>";
    } else if (isTableRow) {
      // Simple table processing
      const cells = trimmedLine.slice(1, -1).split("|");
      const isHeaderSeparator = trimmedLine.includes("---");

      if (!isHeaderSeparator) {
        const tag = isFirstTableRow ? "th" : "td";
        html += "<tr>";
        cells.forEach((cell) => {
          const cellContent = cell.trim();
          html +=
            `<${tag} style="border: 1px solid var(--border-color-hover); padding: 0.5rem;">` +
            cellContent +
            `</${tag}>`;
        });
        html += "</tr>";
        isFirstTableRow = false;
      }
    } else if (isBlockquote) {
      html += "<p>" + trimmedLine.substring(2) + "</p>";
    } else if (line.startsWith("# ")) {
      html += "<h1>" + line.substring(2) + "</h1>";
    } else if (line.startsWith("## ")) {
      html += "<h2>" + line.substring(3) + "</h2>";
    } else if (line.startsWith("### ")) {
      html += "<h3>" + line.substring(4) + "</h3>";
    } else if (line.startsWith("[INFO] ")) {
      html +=
        '<div class="info-box"><i class="fa-solid fa-info-circle" style="color: var(--highlight-color); margin-right: 0.75rem; font-size: 1.5rem;"></i>' +
        line.substring(7) +
        "</div>";
    } else if (
      trimmedLine === "---" ||
      trimmedLine === "**" ||
      trimmedLine === "___"
    ) {
      html +=
        '<hr style="border: 0; height: 1px; background: var(--border-color-hover); margin: 1.25rem 0;">';
    } else {
      // Handle step boxes
      const stepMatch = line.match(/^\[#(\d+)\] (.*?) \| (.*)/);
      if (stepMatch) {
        const [_, stepNum, title, description] = stepMatch;
        let iconClass = "";

        if (stepNum === "1") {
          iconClass = "fa-solid fa-info-circle";
        } else if (stepNum === "2") {
          iconClass = "fa-solid fa-lightbulb";
        } else if (stepNum === "3") {
          iconClass = "fa-solid fa-triangle-exclamation";
        } else if (stepNum === "4") {
          iconClass = "fa-solid fa-circle-exclamation";
        }

        html +=
          '<div class="step-box step-box-' +
          stepNum +
          '"><div class="icon"><i class="' +
          iconClass +
          '"></i></div><div class="text-content"><div class="title">#' +
          stepNum +
          ": " +
          title +
          '</div><div class="description">' +
          description +
          "</div></div></div>";
      } else if (trimmedLine !== "") {
        html += "<p>" + line + "</p>";
      }
    }
  }

  // Close any remaining open tags
  if (listOpen) html += "</ul>";
  if (orderedListOpen) html += "</ol>";
  if (tableOpen) html += "</tbody></table>";
  if (blockquoteOpen) html += "</blockquote>";

  html += "</div>";
  return html;
}

function exportGraphicsAsPng() {
  const preview = document.getElementById("preview");

  if (!preview || !html2canvas) {
    showToast("❌ Błąd: Nie można załadować biblioteki exportu", "error");
    return;
  }

  if (
    !preview.innerHTML ||
    preview.innerHTML.trim() === "" ||
    preview.innerHTML.includes("<!-- Preview będzie tutaj generowany -->")
  ) {
    showToast(
      "❌ Błąd: Preview jest pusty!<br>Wpisz tekst w edytorze i spróbuj ponownie.",
      "error",
      5000,
    );
    return;
  }

  showPngExportModal();
}

function exportGraphicsAsHtml() {
  if (!monacoEditor) return;
  const markdown = monacoEditor.getValue();
  if (!markdown.trim()) {
    showToast(
      "❌ Edytor jest pusty. Wpisz treść i spróbuj ponownie.",
      "warning",
    );
    return;
  }
  const bodyHtml = parseAdvancedMarkdown(markdown);
  const exportedHtml = buildStandaloneHtmlDocument(bodyHtml);
  const blob = new Blob([exportedHtml], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download =
    "grafika-" +
    new Date().toISOString().slice(0, 19).replace(/:/g, "-") +
    ".html";
  link.click();
  URL.revokeObjectURL(url);
  showToast("✅ Plik HTML został pobrany", "success");
}

function buildStandaloneHtmlDocument(contentHtml) {
  const styleBlock = `
:root { --text-color: #1a1a1a; --text-muted: #4a4a4a; --highlight-color: #ff7300; --border-color: #d0d0d0; --border-color-hover: #bdbdbd; --font-family: "JetBrains Mono", "Share Tech Mono", monaco, courier; }
body { margin: 0; padding: 2rem; background: #e6e6e6; color: var(--text-color); font-family: var(--font-family); line-height: 1.5; font-size: 16px; }
.preview-content { max-width: 100%; overflow-wrap: break-word; }
.preview-content h1 { font-size: 1.8rem; color: var(--highlight-color); margin: 0.2em 0 0.5em 0; font-weight: 900; }
.preview-content h2 { font-size: 1.5rem; border-bottom: 1px solid var(--border-color); padding-bottom: 0.25em; margin: 0.2em 0 0.5em 0; }
.preview-content h3 { font-size: 1.2rem; margin: 0.2em 0 0.5em 0; }
.preview-content p { margin: 0.75rem 0; }
.preview-content ul, .preview-content ol { padding-left: 1.5rem; margin: 1rem 0; }
.preview-content li { margin: 0.5rem 0; }
.preview-content blockquote { border-left: 4px solid var(--highlight-color); padding: 1rem 1.5rem; margin: 1.5rem 0; font-style: italic; background: rgba(255,115,0,0.05); }
.preview-content a { color: #2563eb; text-decoration: none; }
.preview-content a:hover { text-decoration: underline; }
.preview-content code { background: #f4f4f4; padding: 0.2em 0.4em; border-radius: 2px; font-size: 0.9em; }
.preview-content img, .content-image { max-width: 100%; height: auto; margin: 1rem 0; border: 1px solid var(--border-color); display: block; }
.preview-content table { width: 100%; border-collapse: collapse; margin: 1.5rem 0; border: 1px solid var(--border-color-hover); }
.preview-content td, .preview-content th { border: 1px solid var(--border-color-hover); padding: 0.5rem; }
.info-box { display: flex; align-items: center; background: rgba(255,115,0,0.05); border-left: 4px solid var(--highlight-color); padding: 1rem; margin: 1.5rem 0; }
.step-box { display: flex; align-items: center; gap: 1rem; padding: 0.5rem 1rem; margin: 1rem 0; border-left: 4px solid; border-radius: 2px; }
.step-box .icon { font-size: 1.5rem; width: 40px; height: 40px; flex-shrink: 0; display: grid; place-items: center; }
.step-box .text-content .title { font-weight: 700; }
.step-box .text-content .description { font-size: 0.9rem; opacity: 0.9; }
.step-box-1 { background: rgba(240,248,255,0.8); color: #1a365d; border-color: #3182ce; }
.step-box-1 .icon { background: #3182ce; color: #f0f8ff; }
.step-box-2 { background: rgba(240,255,244,0.8); color: #1a202c; border-color: #38a169; }
.step-box-2 .icon { background: #38a169; color: #f0fff4; }
.step-box-3 { background: rgba(255,253,240,0.8); color: #744210; border-color: #d69e2e; }
.step-box-3 .icon { background: #d69e2e; color: #fffdff; }
.step-box-4 { background: rgba(255,245,245,0.8); color: #742a2a; border-color: #e53e3e; }
.step-box-4 .icon { background: #e53e3e; color: #fff5f5; }
.preview-content hr { border: 0; height: 1px; background: var(--border-color); margin: 1rem 0; }
`;
  return `<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Eksport grafiki</title>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
<style>${styleBlock}</style>
</head>
<body>
${contentHtml}
</body>
</html>`;
}

function exportGraphicsAsMd() {
  if (!monacoEditor) return;
  const markdown = monacoEditor.getValue();
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download =
    "grafika-" +
    new Date().toISOString().slice(0, 19).replace(/:/g, "-") +
    ".md";
  link.click();
  URL.revokeObjectURL(url);
  showToast("✅ Plik Markdown (.md) został pobrany", "success");
}

function generateAndHandlePng(mode) {
  const preview = document.getElementById("preview");
  const button = document.getElementById("exportGraphicsPng");

  const originalText = button.innerHTML;
  button.innerHTML = "⏳ Generowanie...";
  button.disabled = true;
  button.classList.add("loading");

  const styles = window.getComputedStyle(preview);

  // Temporarily remove height constraints for full capture
  const originalOverflow = preview.style.overflow;
  const originalMaxHeight = preview.style.maxHeight;
  const originalHeight = preview.style.height;

  preview.style.overflow = "visible";
  preview.style.maxHeight = "none";
  preview.style.height = "auto";

  html2canvas(preview, {
    backgroundColor: styles.backgroundColor,
    scale: 2,
    useCORS: true,
    allowTaint: true,
    logging: false,
    width: preview.scrollWidth,
    height: preview.scrollHeight,
    scrollX: 0,
    scrollY: 0,
    foreignObjectRendering: false,
  })
    .then((canvas) => {
      // Restore original styles
      preview.style.overflow = originalOverflow;
      preview.style.maxHeight = originalMaxHeight;
      preview.style.height = originalHeight;

      if (canvas.width === 0 || canvas.height === 0) {
        throw new Error("Canvas jest pusty - brak zawartości do renderowania");
      }

      const dataUrl = canvas.toDataURL("image/png", 1.0);
      currentPngDataUrl = dataUrl;

      if (mode === "download") {
        const link = document.createElement("a");
        link.download =
          "grafika-" +
          new Date().toISOString().slice(0, 19).replace(/:/g, "-") +
          ".png";
        link.href = dataUrl;
        link.click();
        button.innerHTML = "✅ Pobrano!";
        setTimeout(() => {
          button.innerHTML = originalText;
          button.disabled = false;
          button.classList.remove("loading");
        }, 2000);
      } else if (mode === "newtab") {
        const img = new Image();
        img.onload = function () {
          originalPngDimensions = { width: this.width, height: this.height };
          showPngPreviewModal();
          button.innerHTML = originalText;
          button.disabled = false;
          button.classList.remove("loading");
        };
        img.src = dataUrl;
      }
    })
    .catch((err) => {
      // Restore original styles on error
      preview.style.overflow = originalOverflow;
      preview.style.maxHeight = originalMaxHeight;
      preview.style.height = originalHeight;

      console.error("Błąd eksportu:", err);
      button.innerHTML = "❌ Błąd";
      showToast("❌ Błąd eksportu PNG: " + err.message, "error");
      setTimeout(() => {
        button.innerHTML = originalText;
        button.disabled = false;
        button.classList.remove("loading");
      }, 3000);
    });
}

// === HELPER FUNCTIONS ===
function insertTable() {
  showTableModal();
}

// Table Modal Functions

function showTableModal() {
  const tableModal = document.getElementById("tableModal");
  if (tableModal) {
    tableModal.classList.add("show");
    switchTableTab("basic");
    if (monacoEditor) {
      const selection = monacoEditor
        .getModel()
        .getValueInRange(monacoEditor.getSelection());
      if (selection.trim()) {
        switchTableTab("fromtext");
        const textToTable = document.getElementById("textToTable");
        if (textToTable) textToTable.value = selection;
      }
    }
  }
}

function hideTableModal() {
  const tableModal = document.getElementById("tableModal");
  if (tableModal) {
    tableModal.classList.remove("show");
  }
}

function switchTableTab(tab) {
  const basicOptions = document.getElementById("basicTableOptions");
  const textOptions = document.getElementById("textTableOptions");
  const basicTab = document.getElementById("tabBasic");
  const textTab = document.getElementById("tabFromText");

  if (tab === "basic") {
    basicOptions.style.display = "block";
    textOptions.style.display = "none";
    basicTab.classList.add("active");
    textTab.classList.remove("active");
  } else {
    basicOptions.style.display = "none";
    textOptions.style.display = "block";
    basicTab.classList.remove("active");
    textTab.classList.add("active");
  }
}

function generateTable() {
  const basicOptions = document.getElementById("basicTableOptions");
  const isBasicMode = basicOptions.style.display !== "none";
  let tableMarkdown = "";

  if (isBasicMode) {
    const cols = parseInt(document.getElementById("tableColumns").value) || 3;
    const rows = parseInt(document.getElementById("tableRows").value) || 3;
    const hasHeader = document.getElementById("tableHeader").checked;
    tableMarkdown = generateBasicTable(cols, rows, hasHeader);
  } else {
    const text = document.getElementById("textToTable").value.trim();
    const separator = document.getElementById("textSeparator").value;
    const hasHeader = document.getElementById("textTableHeader").checked;
    if (!text) {
      showToast(
        "Proszę wprowadzić tekst do przekształcenia w tabelę.",
        "warning",
      );
      return;
    }
    tableMarkdown = generateTableFromText(text, separator, hasHeader);
  }

  if (monacoEditor && tableMarkdown) {
    const selection = monacoEditor.getSelection();
    monacoEditor.executeEdits("toolbar-action", [
      {
        range: selection,
        text: "\n" + tableMarkdown + "\n\n",
        forceMoveMarkers: true,
      },
    ]);
    monacoEditor.focus();
    updateWordCounter();
  }

  hideTableModal();
}

function generateBasicTable(cols, rows, hasHeader) {
  let table = "";
  let headerRow = "|";
  let separatorRow = "|";

  for (let i = 1; i <= cols; i++) {
    headerRow += ` ${hasHeader ? `Nagłówek ${i}` : `Kolumna ${i}`} |`;
    separatorRow += "-----------|";
  }

  table += headerRow + "\n" + separatorRow + "\n";
  const startRow = hasHeader ? 1 : 0;
  const totalRows = hasHeader ? rows : rows + 1;

  for (let r = startRow; r < totalRows; r++) {
    let dataRow = "|";
    for (let c = 1; c <= cols; c++) {
      dataRow += ` Dane ${r}-${c} |`;
    }
    table += dataRow + "\n";
  }
  return table;
}

function generateTableFromText(text, separator, hasHeader) {
  const lines = text.split("\n").filter((line) => line.trim());
  if (lines.length === 0) return "";
  let detectedSeparator = separator;

  if (separator === "auto") {
    const firstLine = lines[0];
    if (firstLine.includes("|")) detectedSeparator = "|";
    else if (firstLine.includes("\t")) detectedSeparator = "\t";
    else if (firstLine.includes(";")) detectedSeparator = ";";
    else if (firstLine.includes(",")) detectedSeparator = ",";
    else detectedSeparator = " ";
  }
  if (detectedSeparator === "\\t") detectedSeparator = "\t";

  let table = "";
  let maxColumns = 0;
  const parsedLines = lines.map((line) => {
    const cells =
      detectedSeparator === " "
        ? line.trim().split(/\s+/)
        : line.split(detectedSeparator).map((cell) => cell.trim());
    maxColumns = Math.max(maxColumns, cells.length);
    return cells;
  });

  parsedLines.forEach((cells, index) => {
    while (cells.length < maxColumns) cells.push("");
    let row = "|";
    cells.forEach((cell) => {
      row += ` ${cell || ""} |`;
    });
    table += row + "\n";

    if (index === 0 && hasHeader) {
      let separatorRow = "|";
      for (let i = 0; i < maxColumns; i++) separatorRow += "-----------|";
      table += separatorRow + "\n";
    }
  });
  return table;
}

function insertLink() {
  const linkText = prompt("Tekst linku:", "Kliknij tutaj");
  const linkUrl = prompt("Adres URL:", "https://example.com");
  if (linkText && linkUrl) {
    const linkTemplate = `[${linkText}](${linkUrl})`;
    if (!monacoEditor) return;
    const selection = monacoEditor.getSelection();
    monacoEditor.executeEdits("toolbar-action", [
      { range: selection, text: linkTemplate, forceMoveMarkers: true },
    ]);
    monacoEditor.focus();
    updateWordCounter();
  }
}

// === WORD COUNTER ===
function updateWordCounter() {
  if (!monacoEditor) return;
  const text = monacoEditor.getValue();
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const chars = text.length;
  const counter = document.getElementById("word-counter");
  if (counter) {
    counter.textContent = `Słów: ${words} | Znaków: ${chars}`;
  }
}

// === FORMAT LEGEND ===
function createFormatLegend() {
  const container = document.getElementById("format-legend-container");
  if (!container) return;
  const legendSections = [
    {
      id: "headers",
      icon: "fa-solid fa-heading",
      title: "Nagłówki",
      content: [
        { code: "# Tytuł", desc: "Duży nagłówek" },
        { code: "## Podtytuł", desc: "Mniejszy nagłówek" },
        { code: "### Sekcja", desc: "Mały nagłówek" },
      ],
    },
    {
      id: "boxes",
      icon: "fa-solid fa-star",
      title: "Ramki",
      content: [
        { code: "[INFO] Treść", desc: "Ramka informacyjna" },
        { code: "[#1] Tytuł | Opis", desc: "Ramka kroku 1" },
        { code: "[#2] Tytuł | Opis", desc: "Ramka kroku 2" },
      ],
    },
    {
      id: "styling",
      icon: "fa-solid fa-font",
      title: "Style",
      content: [
        { code: "**Tekst**", desc: "<strong>Pogrubienie</strong>" },
        { code: "*Tekst*", desc: "<em>Kursywa</em>" },
        { code: "<u>Tekst</u>", desc: "<u>Podkreślenie</u>" },
        { code: "~~Tekst~~", desc: "<s>Przekreślenie</s>" },
        { code: "`kod`", desc: "<code>Kod inline</code>" },
      ],
    },
    {
      id: "lists",
      icon: "fa-solid fa-list",
      title: "Listy",
      content: [
        { code: "- Punkt", desc: "Lista punktowana" },
        { code: "1. Punkt", desc: "Lista numerowana" },
        { code: "> Cytat", desc: "Cytat/blok" },
      ],
    },
    {
      id: "media",
      icon: "fa-solid fa-image",
      title: "Media",
      content: [
        { code: "![opis](url)", desc: "Obraz z opisem" },
        { code: "[link](url)", desc: "Link do strony" },
        { code: "---", desc: "Linia pozioma" },
      ],
    },
    {
      id: "tools",
      icon: "fa-solid fa-tools",
      title: "Narzędzia",
      content: [
        {
          text: '<i class="fa-solid fa-image" style="color: var(--highlight-color);"></i> - Dodaj obraz',
        },
        {
          text: '<i class="fa-solid fa-icons" style="color: var(--highlight-color);"></i> - Ikony & emoji',
        },
        {
          text: '<i class="fa-solid fa-magic-wand-sparkles" style="color: var(--highlight-color);"></i> - Format tekst',
        },
      ],
    },
  ];

  // Sprawdź, czy legenda jest schowana
  const legendWasHidden = localStorage.getItem("formatLegendHidden") === "1";

  // Zawsze twórz oba elementy – legendę i przycisk pokazania
  let tabsHTML = '<div class="legend-tabs btn-bg btn-bg-full">';
  let contentHTML = "";
  legendSections.forEach((section, index) => {
    const isActive = index === 0 ? "active" : "";
    tabsHTML += `<button class="legend-tab ${isActive}" data-tab="${section.id}"><i class="${section.icon}"></i><span>${section.title}</span></button>`;
    contentHTML += `<div class="legend-tab-content ${isActive}" data-content="${section.id}">`;
    section.content.forEach((item) => {
      contentHTML += item.code
        ? `<p><code>${item.code}</code><span class="result">→ ${item.desc}</span></p>`
        : `<p>${item.text}</p>`;
    });
    contentHTML += "</div>";
  });
  tabsHTML += "</div>";

  container.innerHTML = `
        <div id="format-legend-main" class="format-legend"${legendWasHidden ? ' style="display:none;"' : ""}>
            <div class="legend-header" style="display:flex;align-items:center;justify-content:space-between;">
                <strong>Jak formatować tekst?</strong>
                <div class="btn-bg">
                    <button class="legend-hide-btn" id="legend-hide-btn" title="Ukryj podpowiedzi">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>
            </div>
            <div class="legend-content">${tabsHTML}${contentHTML}</div>
        </div>
        <div class="btn-bg btn-bg-full" id="legend-show-btn-wrap">
            <button class="legend-show-btn" id="legend-show-btn" title="Pokaż podpowiedzi">
                <i class="fa-solid fa-lightbulb"></i> Podpowiedzi formatowania
            </button>
        </div>
    `;

  const tabButtons = container.querySelectorAll(".legend-tab");
  const tabContents = container.querySelectorAll(".legend-tab-content");
  tabButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const targetTab = button.dataset.tab;
      tabButtons.forEach((btn) => btn.classList.remove("active"));
      tabContents.forEach((content) => content.classList.remove("active"));
      button.classList.add("active");
      container
        .querySelector(`[data-content="${targetTab}"]`)
        ?.classList.add("active");
    });
  });

  // Ukrywanie legendy
  const legendMain = container.querySelector("#format-legend-main");
  const hideBtn = container.querySelector("#legend-hide-btn");
  const showBtn = container.querySelector("#legend-show-btn");
  const showBtnWrap = container.querySelector("#legend-show-btn-wrap");
  hideBtn?.addEventListener("click", () => {
    if (legendMain) legendMain.style.display = "none";
    if (showBtnWrap) showBtnWrap.style.display = "flex";
    localStorage.setItem("formatLegendHidden", "1");
  });

  // Odkrywanie legendy
  showBtn?.addEventListener("click", () => {
    if (legendMain) legendMain.style.display = "";
    if (showBtnWrap) showBtnWrap.style.display = "none";
    localStorage.setItem("formatLegendHidden", "0");
  });

  // Prewencyjnie ustaw wyświetlanie legendy zgodnie z localStorage
  if (legendWasHidden) {
    if (legendMain) legendMain.style.display = "none";
    if (showBtnWrap) showBtnWrap.style.display = "flex";
  } else {
    if (legendMain) legendMain.style.display = "";
    if (showBtnWrap) showBtnWrap.style.display = "none";
  }
}

// === MODAL FUNCTIONS ===
function showConfirmModal() {
  const confirmModal = document.getElementById("confirmModal");
  if (confirmModal) confirmModal.classList.add("show");
}
function hideConfirmModal() {
  const confirmModal = document.getElementById("confirmModal");
  if (confirmModal) confirmModal.classList.remove("show");
  pendingAction = null;
}
function confirmAction() {
  if (pendingAction) {
    pendingAction();
    pendingAction = null;
  }
  hideConfirmModal();
}

function showPngExportModal() {
  const pngExportModal = document.getElementById("pngExportModal");
  if (pngExportModal) pngExportModal.classList.add("show");
}
function hidePngExportModal() {
  const pngExportModal = document.getElementById("pngExportModal");
  if (pngExportModal) pngExportModal.classList.remove("show");
}
function handlePngExport(mode) {
  hidePngExportModal();
  generateAndHandlePng(mode);
}

function showIconsModal() {
  const iconsModal = document.getElementById("iconsModal");
  if (iconsModal) iconsModal.classList.add("show");
}
function hideIconsModal() {
  const iconsModal = document.getElementById("iconsModal");
  if (iconsModal) iconsModal.classList.remove("show");
}
function insertIcon(icon) {
  if (!monacoEditor) return;
  const iconText = icon.includes("<") ? icon + " " : icon + " ";
  monacoEditor.executeEdits("toolbar-action", [
    {
      range: monacoEditor.getSelection(),
      text: iconText,
      forceMoveMarkers: true,
    },
  ]);
  monacoEditor.focus();
  updateWordCounter();
  hideIconsModal();
}

function showImageModal() {
  const imageModal = document.getElementById("imageModal");
  if (imageModal) {
    imageModal.classList.add("show");
    setTimeout(() => {
      const imageUrlInput = document.getElementById("imageUrl");
      if (imageUrlInput) imageUrlInput.focus();
    }, 100);
    clearImageForm();
  }
}
function hideImageModal() {
  const imageModal = document.getElementById("imageModal");
  if (imageModal) imageModal.classList.remove("show");
  clearImageForm();
}
function clearImageForm() {
  const imageUrlInput = document.getElementById("imageUrl");
  const imageAltInput = document.getElementById("imageAlt");
  const imageFileInput = document.getElementById("imageFile");
  const fileInfo = document.getElementById("fileInfo");

  if (imageUrlInput) imageUrlInput.value = "";
  if (imageAltInput) imageAltInput.value = "";
  if (imageFileInput) imageFileInput.value = "";
  if (fileInfo) fileInfo.style.display = "none";

  selectedLocalImageData = null;

  // Reset to URL tab
  switchImageTab("url");

  resetImagePreview();
}
function resetImagePreview() {
  const imagePreview = document.getElementById("imagePreview");
  if (imagePreview)
    imagePreview.innerHTML =
      '<i class="fa-solid fa-image" style="font-size: 2rem; opacity: 0.5;"></i><p style="margin: 0.5rem 0 0 0; font-size: 0.875rem;">Podgląd pojawi się tutaj</p>';
}
function updateImagePreview() {
  const imageUrlInput = document.getElementById("imageUrl");
  const imageAltInput = document.getElementById("imageAlt");
  const imagePreview = document.getElementById("imagePreview");
  const activeTab = document.querySelector(".image-tab.active");

  if (!imagePreview) return;

  const alt = imageAltInput
    ? imageAltInput.value.trim() || "Podgląd obrazu"
    : "Podgląd obrazu";

  // Check if we're on local tab and have local image data
  if (
    activeTab &&
    activeTab.dataset.tab === "local" &&
    selectedLocalImageData
  ) {
    imagePreview.innerHTML = `<img src="${selectedLocalImageData.dataUrl}" alt="${alt}" style="max-width: 100%; max-height: 150px; border-radius: 0; display: block; margin: 0 auto;">`;
    return;
  }

  // URL tab logic
  if (!imageUrlInput) {
    resetImagePreview();
    return;
  }

  const url = imageUrlInput.value.trim();

  if (url && isValidImageUrl(url)) {
    imagePreview.innerHTML = `<img src="${url}" alt="${alt}" style="max-width: 100%; max-height: 150px; border-radius: 0; display: block; margin: 0 auto;" onerror="this.parentElement.innerHTML = '<i class=\'fa-solid fa-exclamation-triangle\' style=\'color: #dc2626; font-size: 2rem;\'></i><p style=\'margin: 0.5rem 0 0 0; font-size: 0.875rem; color: #dc2626;\'>Nie można załadować obrazu</p>';">`;
  } else if (url) {
    imagePreview.innerHTML =
      '<i class="fa-solid fa-exclamation-triangle" style="color: #f59e0b; font-size: 2rem;"></i><p style="margin: 0.5rem 0 0 0; font-size: 0.875rem; color: #f59e0b;">Nieprawidłowy URL obrazu</p>';
  } else {
    resetImagePreview();
  }
}
function isValidImageUrl(url) {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}
function insertImage() {
  if (!monacoEditor) return;

  const imageAltInput = document.getElementById("imageAlt");
  const activeTab = document.querySelector(".image-tab.active");
  const alt = imageAltInput ? imageAltInput.value.trim() || "Obraz" : "Obraz";

  let imageMarkdown = "";

  // Check if we're using local image
  if (
    activeTab &&
    activeTab.dataset.tab === "local" &&
    selectedLocalImageData
  ) {
    // Use full base64 URL for proper image loading
    imageMarkdown = `![${alt}](${selectedLocalImageData.dataUrl})\n`;
  } else {
    // URL image logic
    const imageUrlInput = document.getElementById("imageUrl");
    if (!imageUrlInput) return;

    const url = imageUrlInput.value.trim();
    if (!url) {
      imageUrlInput.focus();
      return;
    }
    imageMarkdown = `![${alt}](${url})\n`;
  }

  const selection = monacoEditor.getSelection();
  monacoEditor.executeEdits("toolbar-action", [
    { range: selection, text: imageMarkdown, forceMoveMarkers: true },
  ]);

  // Auto-fold long base64 lines after insertion
  if (
    activeTab &&
    activeTab.dataset.tab === "local" &&
    selectedLocalImageData
  ) {
    setTimeout(() => {
      const model = monacoEditor.getModel();
      const lines = model.getLinesContent();

      // Find the line with long base64 URL and fold it
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (
          line.includes("![") &&
          line.includes("](data:image") &&
          line.length > 100
        ) {
          monacoEditor.setHiddenAreas([
            {
              startLineNumber: i + 1,
              endLineNumber: i + 1,
            },
          ]);
          break;
        }
      }
    }, 100);
  }

  monacoEditor.focus();
  updateWordCounter();
  hideImageModal();
}
async function pasteImageFromClipboard() {
  try {
    const imageUrlInput = document.getElementById("imageUrl");
    if (imageUrlInput) {
      imageUrlInput.value = await navigator.clipboard.readText();
      updateImagePreview();
    }
  } catch (err) {
    const imageUrlInput = document.getElementById("imageUrl");
    if (imageUrlInput) imageUrlInput.focus();
  }
}

// Global variable to store selected local image data
let selectedLocalImageData = null;

function switchImageTab(tabName) {
  // Update tab buttons
  const tabs = document.querySelectorAll(".image-tab");
  tabs.forEach((tab) => {
    tab.classList.remove("active");
    if (tab.dataset.tab === tabName) {
      tab.classList.add("active");
    }
  });

  // Show/hide sections
  const urlSection = document.getElementById("urlSection");
  const localSection = document.getElementById("localSection");

  if (tabName === "url") {
    urlSection.style.display = "block";
    localSection.style.display = "none";
    selectedLocalImageData = null; // Clear local image data
  } else {
    urlSection.style.display = "none";
    localSection.style.display = "block";
  }

  // Update preview based on current tab
  updateImagePreview();
}

function handleLocalImageSelect() {
  const fileInput = document.getElementById("imageFile");
  const fileInfo = document.getElementById("fileInfo");
  const fileName = document.getElementById("fileName");
  const fileSize = document.getElementById("fileSize");
  const imageAltInput = document.getElementById("imageAlt");

  if (!fileInput.files || fileInput.files.length === 0) {
    fileInfo.style.display = "none";
    selectedLocalImageData = null;
    resetImagePreview();
    return;
  }

  const file = fileInput.files[0];

  // Validate file type
  if (!file.type.startsWith("image/")) {
    showToast(
      "Proszę wybrać plik obrazu (JPG, PNG, GIF, WebP, itp.)",
      "warning",
    );
    fileInput.value = "";
    return;
  }

  // Validate file size (max 5MB)
  const maxSize = 5 * 1024 * 1024; // 5MB
  if (file.size > maxSize) {
    showToast("Plik jest za duży. Maksymalny rozmiar to 5MB.", "error");
    fileInput.value = "";
    return;
  }

  // Show file info
  fileName.textContent = file.name;
  fileSize.textContent = formatFileSize(file.size);
  fileInfo.style.display = "block";

  // Auto-fill alt text if empty
  if (imageAltInput && !imageAltInput.value.trim()) {
    const nameWithoutExt = file.name.replace(/\.[^/.]+$/, "");
    imageAltInput.value = nameWithoutExt;
  }

  // Convert to base64 and store
  const reader = new FileReader();
  reader.onload = function (e) {
    selectedLocalImageData = {
      dataUrl: e.target.result,
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type,
    };
    updateImagePreview();
  };
  reader.readAsDataURL(file);
}

function formatFileSize(bytes) {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

function showFormatModal() {
  const formatModal = document.getElementById("formatModal");
  if (formatModal) {
    formatModal.classList.add("show");
    setTimeout(() => {
      const formatTextArea = document.getElementById("formatTextArea");
      if (formatTextArea) formatTextArea.focus();
    }, 100);
  }
}
function hideFormatModal() {
  const formatModal = document.getElementById("formatModal");
  if (formatModal) formatModal.classList.remove("show");
  const formatTextArea = document.getElementById("formatTextArea");
  if (formatTextArea) formatTextArea.value = "";
}
function formatText() {
  if (!monacoEditor) return;
  const textarea = document.getElementById("formatTextArea");
  const currentText = textarea.value;
  if (!currentText.trim()) {
    textarea.focus();
    return;
  }
  const opts = {
    headers: document.getElementById("autoHeaders").checked,
    bold: document.getElementById("autoBold").checked,
    lists: document.getElementById("autoLists").checked,
    steps: document.getElementById("autoSteps").checked,
    info: document.getElementById("autoInfo").checked,
  };
  const formattedText = currentText
    .replace(/\r\n/g, "\n")
    .replace(/\t/g, " ")
    .replace(/[ ]{2,}/g, " ")
    .trim();
  const lines = formattedText.split("\n");
  const processedLines = lines.map((line) => {
    let pLine = line.trim();
    if (!pLine) return "";
    if (
      opts.headers &&
      pLine.length > 3 &&
      !pLine.startsWith("#") &&
      !pLine.startsWith("[")
    ) {
      if (/(INSTRUKCJA|PROCEDURA|REGULAMIN)/i.test(pLine)) pLine = `# ${pLine}`;
      else if (
        (pLine.match(/[A-ZĄĆĘŁŃÓŚŹŻ]/g) || []).length /
          (pLine.match(/[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]/g) || []).length >
          0.5 &&
        pLine.length < 50
      )
        pLine = `## ${pLine}`;
    }
    if (opts.bold)
      pLine = pLine
        .replace(/(WAŻNE|UWAGA|PAMIĘTAJ|OSTRZEŻENIE|PILNE)/gi, "**$1**")
        .replace(/(\d+([.,]\d+)?\s*(%|zł|pln|szt\.?|vat))/gi, "**$1**");
    if (opts.lists) {
      if (
        /^\s*\d+[\.\)]\s/.test(pLine) &&
        (!opts.steps || parseInt(pLine.match(/^\s*(\d+)/)[1]) > 4)
      )
        pLine = pLine.replace(/^\s*\d+[\.\)]\s*/, "- ");
      else if (/^\s*[•\-\*►▪▫→]\s/.test(pLine))
        pLine = pLine.replace(/^\s*[•\-\*►▪▫→]\s*/, "- ");
    }
    if (opts.steps) {
      const stepMatch =
        pLine.match(/^\s*(\d+)[\.\)]\s*(.+)/) ||
        pLine.match(/^(?:-\s*)?(?:krok\s*)?(\d+)[\.\):\s]+(.+)/i);
      if (stepMatch && parseInt(stepMatch[1]) <= 4) {
        const [, num, content] = stepMatch;
        if (content.includes("|")) pLine = `[#${num}] ${content}`;
        else {
          const sep = [" - ", " – ", " — ", ": "].find((s) =>
            content.includes(s),
          );
          const [title, desc] = sep
            ? content.split(sep, 2)
            : [content, "Wykonaj zgodnie z instrukcją"];
          pLine = `[#${num}] ${title.trim()} | ${desc.trim()}`;
        }
      }
    }
    if (
      opts.info &&
      /^\s*(UWAGA|INFORMACJA|WAŻNE|PAMIĘTAJ|WSKAZÓWKA|INFO|NOTA)[:\.!\s]/i.test(
        pLine,
      )
    )
      pLine = pLine.replace(
        /^\s*(UWAGA|INFORMACJA|WAŻNE|PAMIĘTAJ|WSKAZÓWKA|INFO|NOTA)[:\.!\s]*/i,
        "[INFO] ",
      );
    return pLine;
  });
  monacoEditor.setValue(processedLines.join("\n"));
  updatePreview();
  hideFormatModal();
}
function clearFormatTextArea() {
  const ta = document.getElementById("formatTextArea");
  ta.value = "";
  ta.focus();
}
function loadTestText() {
  document.getElementById("formatTextArea").value =
    "INSTRUKCJA OBSŁUGI\nBezpieczeństwo\n\n1. Sprawdzenie połączeń\n2. Włączenie zasilania\n3. Kalibracja systemu\n\nUWAGA: Przeczytaj instrukcję!\nKoszt serwisu: 150 zł + 23% VAT";
}
async function pasteFromClipboard() {
  try {
    document.getElementById("formatTextArea").value =
      await navigator.clipboard.readText();
  } catch (err) {}
}

// === PNG Preview Modal ===
let currentPngDataUrl = "";
let originalPngDimensions = { width: 0, height: 0 };

function showPngPreviewModal() {
  const pngPreviewModal = document.getElementById("pngPreviewModal");
  if (!pngPreviewModal) return;

  const pngPreviewImage = document.getElementById("pngPreviewImage");
  if (pngPreviewImage) pngPreviewImage.src = currentPngDataUrl;

  const widthInput = document.getElementById("pngWidth");
  const heightInput = document.getElementById("pngHeight");
  const aspectRatio = document.getElementById("pngAspectRatio");

  if (widthInput) widthInput.value = originalPngDimensions.width;
  if (heightInput) heightInput.value = originalPngDimensions.height;
  if (aspectRatio) aspectRatio.checked = true;

  if (widthInput) widthInput.addEventListener("input", handleWidthChange);
  if (heightInput) heightInput.addEventListener("input", handleHeightChange);

  pngPreviewModal.classList.add("show");
}

function hidePngPreviewModal() {
  const pngPreviewModal = document.getElementById("pngPreviewModal");
  if (!pngPreviewModal) return;

  const widthInput = document.getElementById("pngWidth");
  const heightInput = document.getElementById("pngHeight");

  if (widthInput) widthInput.removeEventListener("input", handleWidthChange);
  if (heightInput) heightInput.removeEventListener("input", handleHeightChange);

  pngPreviewModal.classList.remove("show");
  currentPngDataUrl = "";
}

function handleWidthChange(e) {
  if (document.getElementById("pngAspectRatio").checked) {
    const newWidth = e.target.value;
    const aspectRatio =
      originalPngDimensions.height / originalPngDimensions.width;
    document.getElementById("pngHeight").value = Math.round(
      newWidth * aspectRatio,
    );
  }
}

function handleHeightChange(e) {
  if (document.getElementById("pngAspectRatio").checked) {
    const newHeight = e.target.value;
    const aspectRatio =
      originalPngDimensions.width / originalPngDimensions.height;
    document.getElementById("pngWidth").value = Math.round(
      newHeight * aspectRatio,
    );
  }
}

function openImageInNewTabWithOptions() {
  const width = document.getElementById("pngWidth").value;
  const height = document.getElementById("pngHeight").value;
  const bgColor = document.getElementById("pngBgColor").value;

  const newTab = window.open();
  newTab.document.write(`
        <!DOCTYPE html>
        <html lang="pl">
        <head>
          <meta charset="UTF-8">
          <title>Podgląd Grafiki PNG</title>
          <style>
            body { 
                margin: 0; 
                padding: 2rem;
                background-color: ${bgColor}; 
                display: flex;
                justify-content: center;
                align-items: center;
                min-height: 100vh;
                box-sizing: border-box;
                font-family: sans-serif;
            }
            .container {
                display: flex;
                justify-content: center;
                align-items: center;
                /* Delikatny cień, żeby obrazek ładnie odcinał się od tła */
                background: transparent;
            }
            img { 
                display: block;
                border: none;
                margin: 0;
                padding: 0;
                /* Ustawione wymiary, ale responsywne na mniejszych ekranach */
                width: ${width}px;
                height: ${height}px;
                max-width: 100%;
                object-fit: contain;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <img src="${currentPngDataUrl}" alt="Wyeksportowana grafika">
          </div>
        </body>
        </html>
    `);
  newTab.document.close();
  hidePngPreviewModal();
}

// Event listeners - będą dodane po załadowaniu DOM
document.addEventListener("DOMContentLoaded", function () {
  const imageUrlInput = document.getElementById("imageUrl");
  const imageAltInput = document.getElementById("imageAlt");
  if (imageUrlInput)
    imageUrlInput.addEventListener("input", updateImagePreview);
  if (imageAltInput)
    imageAltInput.addEventListener("input", updateImagePreview);
});
window.hideConfirmModal = hideConfirmModal;
window.confirmAction = confirmAction;
window.showIconsModal = showIconsModal;
window.hideIconsModal = hideIconsModal;
window.insertIcon = insertIcon;
window.showImageModal = showImageModal;
window.hideImageModal = hideImageModal;
window.insertImage = insertImage;
window.clearImageForm = clearImageForm;
window.pasteImageFromClipboard = pasteImageFromClipboard;
window.switchImageTab = switchImageTab;
window.handleLocalImageSelect = handleLocalImageSelect;
window.showFormatModal = showFormatModal;
window.hideFormatModal = hideFormatModal;
window.formatText = formatText;
window.clearFormatTextArea = clearFormatTextArea;
window.loadTestText = loadTestText;
window.pasteFromClipboard = pasteFromClipboard;
window.exportGraphicsAsPng = exportGraphicsAsPng;
window.exportGraphicsAsHtml = exportGraphicsAsHtml;
window.exportGraphicsAsMd = exportGraphicsAsMd;
window.hidePngExportModal = hidePngExportModal;
window.handlePngExport = handlePngExport;
window.hideTableModal = hideTableModal;
window.switchTableTab = switchTableTab;
window.generateTable = generateTable;
window.hidePngPreviewModal = hidePngPreviewModal;
window.openImageInNewTabWithOptions = openImageInNewTabWithOptions;
window.toggleBottomRuler = toggleBottomRuler;
window.toggleMagneticSnap = toggleMagneticSnap;
window.centerResizer = centerResizer;

// === ADVANCED TEXT TRANSFORM FUNCTIONS ===
function showAdvancedTransformModal() {
  const transformModal = document.getElementById("advancedTransformModal");
  if (transformModal) {
    transformModal.classList.add("show");
    setTimeout(() => {
      const transformTextArea = document.getElementById("transformTextArea");
      if (transformTextArea) transformTextArea.focus();
    }, 100);

    // Załaduj zaznaczony tekst jeśli istnieje
    if (monacoEditor && !monacoEditor.getSelection().isEmpty()) {
      loadSelectedTextToTransform();
    }

    // Dodaj event listener do aktualizacji statystyk
    const transformTextArea = document.getElementById("transformTextArea");
    if (transformTextArea) {
      transformTextArea.addEventListener("input", updateTransformStats);
      updateTransformStats(); // Początkowa aktualizacja
    }
  }
}

function hideAdvancedTransformModal() {
  const transformModal = document.getElementById("advancedTransformModal");
  if (transformModal) {
    transformModal.classList.remove("show");
    const transformTextArea = document.getElementById("transformTextArea");
    if (transformTextArea) {
      transformTextArea.removeEventListener("input", updateTransformStats);
    }
  }
}

function loadSelectedTextToTransform() {
  if (!monacoEditor) return;
  const selection = monacoEditor.getSelection();
  if (!selection.isEmpty()) {
    const selectedText = monacoEditor.getModel().getValueInRange(selection);
    const transformTextArea = document.getElementById("transformTextArea");
    if (transformTextArea) {
      transformTextArea.value = selectedText;
      updateTransformStats();
    }
  }
}

async function pasteToTransformArea() {
  try {
    const transformTextArea = document.getElementById("transformTextArea");
    if (transformTextArea) {
      transformTextArea.value = await navigator.clipboard.readText();
      updateTransformStats();
    }
  } catch (err) {
    const transformTextArea = document.getElementById("transformTextArea");
    if (transformTextArea) transformTextArea.focus();
  }
}

function clearTransformArea() {
  const transformTextArea = document.getElementById("transformTextArea");
  if (transformTextArea) {
    transformTextArea.value = "";
    updateTransformStats();
    transformTextArea.focus();
  }
}

function updateTransformStats() {
  const transformTextArea = document.getElementById("transformTextArea");
  const statsDiv = document.getElementById("transformStats");

  if (!transformTextArea || !statsDiv) return;

  const text = transformTextArea.value;
  if (!text.trim()) {
    statsDiv.textContent = "Wklej tekst, aby zobaczyć statystyki...";
    return;
  }

  const lines = text.split("\n");
  const nonEmptyLines = lines.filter((line) => line.trim());
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const chars = text.length;
  const charsNoSpaces = text.replace(/\s/g, "").length;
  const uniqueLines = [...new Set(lines)];
  const duplicateLines = lines.length - uniqueLines.length;

  statsDiv.innerHTML = `
        📊 <strong>Statystyki tekstu:</strong><br>
        • Linie: ${lines.length} (${nonEmptyLines.length} niepustych)<br>
        • Słowa: ${words}<br>
        • Znaki: ${chars} (${charsNoSpaces} bez spacji)<br>
        • Duplikaty linii: ${duplicateLines}
    `;
}

function applyTransform(transformType) {
  const transformTextArea = document.getElementById("transformTextArea");
  if (!transformTextArea) return;

  let text = transformTextArea.value;
  if (!text.trim()) return;

  let transformedText = text;

  switch (transformType) {
    case "reverse":
      transformedText = text.split("").reverse().join("");
      break;

    case "removeSpaces":
      transformedText = text.replace(/\s+/g, "");
      break;

    case "removeEmptyLines":
      transformedText = text
        .split("\n")
        .filter((line) => line.trim())
        .join("\n");
      break;

    case "trimLines":
      transformedText = text
        .split("\n")
        .map((line) => line.trim())
        .join("\n");
      break;

    case "removeDuplicates":
      const lines = text.split("\n");
      const uniqueLines = [...new Set(lines)];
      transformedText = uniqueLines.join("\n");
      break;

    case "sortAsc":
      const linesAsc = text.split("\n");
      transformedText = linesAsc
        .sort((a, b) => a.localeCompare(b, "pl"))
        .join("\n");
      break;

    case "sortDesc":
      const linesDesc = text.split("\n");
      transformedText = linesDesc
        .sort((a, b) => b.localeCompare(a, "pl"))
        .join("\n");
      break;

    case "shuffle":
      const linesToShuffle = text.split("\n");
      for (let i = linesToShuffle.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [linesToShuffle[i], linesToShuffle[j]] = [
          linesToShuffle[j],
          linesToShuffle[i],
        ];
      }
      transformedText = linesToShuffle.join("\n");
      break;

    case "removeAccents":
      transformedText = text
        .replace(/[ąĄ]/g, "a")
        .replace(/[ćĆ]/g, "c")
        .replace(/[ęĘ]/g, "e")
        .replace(/[łŁ]/g, "l")
        .replace(/[ńŃ]/g, "n")
        .replace(/[óÓ]/g, "o")
        .replace(/[śŚ]/g, "s")
        .replace(/[źżŹŻ]/g, "z");
      break;

    case "toSlug":
      transformedText = text
        .toLowerCase()
        .replace(/[ąĄ]/g, "a")
        .replace(/[ćĆ]/g, "c")
        .replace(/[ęĘ]/g, "e")
        .replace(/[łŁ]/g, "l")
        .replace(/[ńŃ]/g, "n")
        .replace(/[óÓ]/g, "o")
        .replace(/[śŚ]/g, "s")
        .replace(/[źżŹŻ]/g, "z")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      break;

    case "numberLines":
      const linesToNumber = text.split("\n");
      transformedText = linesToNumber
        .map((line, index) => `${index + 1}. ${line}`)
        .join("\n");
      break;

    default:
      return;
  }

  transformTextArea.value = transformedText;
  updateTransformStats();
}

function insertTransformedText() {
  if (!monacoEditor) return;

  const transformTextArea = document.getElementById("transformTextArea");
  if (!transformTextArea || !transformTextArea.value.trim()) {
    transformTextArea?.focus();
    return;
  }

  const transformedText = transformTextArea.value;
  const selection = monacoEditor.getSelection();

  monacoEditor.executeEdits("insert-transformed", [
    {
      range: selection,
      text: transformedText,
      forceMoveMarkers: true,
    },
  ]);

  monacoEditor.focus();
  updateWordCounter();
  hideAdvancedTransformModal();
}

// Dodaj funkcje do globalnego scope
window.showAdvancedTransformModal = showAdvancedTransformModal;
window.hideAdvancedTransformModal = hideAdvancedTransformModal;
window.loadSelectedTextToTransform = loadSelectedTextToTransform;
window.pasteToTransformArea = pasteToTransformArea;
window.clearTransformArea = clearTransformArea;
window.applyTransform = applyTransform;
window.insertTransformedText = insertTransformedText;

document.addEventListener("click", (e) => {
  if (e.target.classList.contains("modal-overlay"))
    e.target.classList.remove("show");
  if (e.target.closest(".icon-btn"))
    insertIcon(e.target.closest(".icon-btn").dataset.icon);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape")
    document
      .querySelectorAll(".modal-overlay.show")
      .forEach((m) => m.classList.remove("show"));
});

// === AUTO-SAVE FUNCTIONALITY ===
function initializeAutoSave() {
  // Auto-save is handled in onDidChangeModelContent

  // Add tooltip to save status
  const statusEl = document.getElementById("save-status");
  if (statusEl) {
    statusEl.title = "Postęp jest zapisywany lokalnie w przeglądarce";
    statusEl.style.cursor = "help";
  }

  // Show info toast on startup
  setTimeout(() => {
    showToast("ℹ️ Twoje zmiany są zapisywane automatycznie", "info", 4000);
  }, 1000);

  console.log("💾 Auto-save initialized");
}

function saveContent() {
  if (!monacoEditor) return;
  const content = monacoEditor.getValue();
  localStorage.setItem("editorContent", content);

  // Update status indicator
  const statusEl = document.getElementById("save-status");
  if (statusEl) {
    statusEl.textContent = "Zapisano";
    statusEl.style.opacity = "1";
    setTimeout(() => {
      statusEl.style.opacity = "0.5";
    }, 2000);
  }
}

function loadContent() {
  return localStorage.getItem("editorContent");
}

// === TOAST NOTIFICATION SYSTEM ===
function initializeToastStyles() {
  const style = document.createElement("style");
  style.innerHTML = `
        
    `;
  document.head.appendChild(style);

  // Create container
  const container = document.createElement("div");
  container.className = "toast-container";
  container.id = "toast-container";
  document.body.appendChild(container);
}

function showToast(message, type = "info", duration = 3000) {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;

  let icon = "fa-info-circle";
  if (type === "success") icon = "fa-check-circle";
  if (type === "error") icon = "fa-exclamation-circle";
  if (type === "warning") icon = "fa-exclamation-triangle";

  toast.innerHTML = `
        <i class="fa-solid ${icon} toast-icon"></i>
        <span>${message}</span>
    `;

  container.appendChild(toast);

  // Trigger animation
  requestAnimationFrame(() => {
    toast.classList.add("show");
  });

  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => {
      toast.remove();
    }, 300);
  }, duration);
}

// Expose to window
window.showToast = showToast;

// === HTML COMPONENTS GENERATOR ===
// Generuje komponenty HTML dynamicznie, żeby zmniejszyć kod w index.html
// === TOOLBAR GENERATOR (2 Rzędy) ===
function generateToolbar() {
  // Definicja ikon i przycisków w uporządkowanych sekcjach
  const toolbarSections = [
    {
      // 1. Nagłówki i struktury
      buttons: [
        {
          title: "Dodaj Tytuł Główny",
          action: "insert",
          value: "# Tytuł Główny ",
          icon: "fa-heading",
        },
        {
          title: "Dodaj Podtytuł",
          action: "insert",
          value: "## Podtytuł ",
          icon: "fa-paragraph",
        },
        {
          title: "Dodaj Sekcję",
          action: "insert",
          value: "### Sekcja ",
          icon: "fa-section",
          style: "color: #4f46e5;",
        },
      ],
    },
    {
      // 2. Formatowanie tekstu
      buttons: [
        {
          title: "Dodaj Info Box",
          action: "insert",
          value: "[INFO] ",
          icon: "fa-circle-info",
        },
        {
          title: "Dodaj Cytat",
          action: "wrap",
          value: "> ",
          icon: "fa-quote-left",
          style: "color: #6b7280;",
        },
        { title: "Pogrubienie", action: "wrap", value: "**", icon: "fa-bold" },
      ],
    },
    {
      // 3. Zmiana wielkości liter
      buttons: [
        { title: "Kursywa", action: "wrap", value: "*", icon: "fa-italic" },
        {
          title: "Podkreślenie",
          action: "wrap",
          value: "<u>",
          icon: "fa-underline",
        },
        {
          title: "Przekreślenie",
          action: "wrap",
          value: "~~",
          icon: "fa-strikethrough",
        },
      ],
    },
    {
      // 4. Listy i układy
      buttons: [
        {
          title: "Kod inline",
          action: "wrap",
          value: "`",
          icon: "fa-code",
          style: "color: #7c3aed;",
        },
        {
          title: "Wielkie litery",
          action: "case",
          caseType: "upper",
          icon: "fa-arrow-up-a-z",
        },
        {
          title: "Małe litery",
          action: "case",
          caseType: "lower",
          icon: "fa-arrow-down-a-z",
        },
        {
          title: "Kapitalizacja",
          action: "case",
          caseType: "capitalize",
          icon: "fa-text-height",
        },
      ],
    },
    {
      // 5. Elementy specjalne
      buttons: [
        {
          title: "Dodaj linię poziomą",
          action: "insert",
          value: "---",
          icon: "fa-minus",
          style: "color: #6b7280;",
        },
        {
          title: "Lista punktowa",
          action: "insert",
          value: "- ",
          icon: "fa-list-ul",
        },
        {
          title: "Lista numerowana",
          action: "insert",
          value: "1. ",
          icon: "fa-list-ol",
        },
      ],
    },
    // --- KONIEC PIERWSZEGO RZĘDU ---
    {
      // 6. Ikony biznesowe
      buttons: [
        {
          title: "Dodaj tabelę",
          action: "insert-table",
          icon: "fa-table",
          style: "color: #059669;",
        },
        {
          title: "Dodaj link",
          action: "insert-link",
          icon: "fa-link",
          style: "color: #2563eb;",
        },
        {
          title: "Ikony i emotki",
          action: "show-icons",
          icon: "fa-icons",
          style: "color: #fbbf24;",
        },
      ],
    },
    {
      // 7. Kroki
      buttons: [
        {
          title: "Dodaj obrazek",
          action: "show-image",
          icon: "fa-image",
          style: "color: #7c3aed;",
        },
        {
          title: "Sukces/Zakończenie",
          action: "insert",
          value: "✅ ",
          icon: "fa-check-circle",
          style: "color: #10b981;",
        },
        {
          title: "Problem/Błąd",
          action: "insert",
          value: "❌ ",
          icon: "fa-times-circle",
          style: "color: #ef4444;",
        },
      ],
    },
    {
      // 8. Linia pozioma
      buttons: [
        {
          title: "W trakcie",
          action: "insert",
          value: "⏳ ",
          icon: "fa-hourglass-half",
          style: "color: #f59e0b;",
        },
        {
          title: "Priorytet",
          action: "insert",
          value: "🔥 ",
          icon: "fa-fire",
          style: "color: #dc2626;",
        },
        {
          title: "Przekształć tekst na format",
          action: "format-text",
          icon: "fa-magic-wand-sparkles",
          style: "color: #ed993a;",
        },
      ],
    },
    {
      // 9. Akcje
      buttons: [
        {
          title: "Dodaj Krok 1",
          action: "insert",
          value: "[#1] Tytuł | Opis... ",
          icon: "fa-1",
          style: "color: #0d47a1;",
        },
        {
          title: "Dodaj Krok 2",
          action: "insert",
          value: "[#2] Tytuł | Opis... ",
          icon: "fa-2",
          style: "color: #43a10d;",
        },
        {
          title: "Dodaj Krok 3",
          action: "insert",
          value: "[#3] Tytuł | Opis... ",
          icon: "fa-3",
          style: "color: #ffa600;",
        },
        {
          title: "Dodaj Krok 4",
          action: "insert",
          value: "[#4] Tytuł | Opis... ",
          icon: "fa-4",
          style: "color: #ff0000;",
        },
      ],
    },
    {
      // 10. Przekształcanie tekstu
      buttons: [
        {
          title: "Cofnij (Ctrl+Z)",
          action: "undo",
          icon: "fa-undo",
          style: "color: #6b7280;",
        },
        {
          title: "Wyczyść edytor",
          action: "clear",
          icon: "fa-trash",
          style: "color: #dc2626;",
        },
        {
          title: "Ponów (Ctrl+Y)",
          action: "redo",
          icon: "fa-redo",
          style: "color: #6b7280;",
        },
      ],
    },
    {
      // 11. Dodatkowe przekształcenia (dodatkowa sekcja by było równo)
      buttons: [
        {
          title: "Odwróć tekst",
          action: "reverse-text",
          icon: "fa-arrows-rotate",
          style: "color: #8b5cf6;",
        },
        {
          title: "Usuń duplikaty linii",
          action: "remove-duplicates",
          icon: "fa-layer-group",
          style: "color: #06b6d4;",
        },
        {
          title: "Zaawansowane przekształcenia",
          action: "advanced-transform",
          icon: "fa-gears",
          style: "color: #f59e0b;",
        },
      ],
    },
  ];

  // Funkcja do budowania przycisku na podstawie definicji
  function buildButton(btn) {
    const attrs = [
      `title="${btn.title}"`,
      `data-action="${btn.action}"`,
      btn.value ? `data-value="${btn.value}"` : "",
      btn.caseType ? `data-case="${btn.caseType}"` : "",
    ]
      .filter(Boolean)
      .join(" ");
    return `<button ${attrs}>
                <i class="fa-solid ${btn.icon}"></i>
            </button>`;
  }

  // Funkcja pomocnicza do generowania HTML dla zestawu sekcji
  function renderRowHTML(sections) {
    return sections
      .map(
        (section) =>
          section.buttons.map(buildButton).join("") +
          '<div class="separator"></div>',
      )
      .join("")
      .replace(/<div class="separator"><\/div>$/, "");
  }

  // --- LOGIKA PODZIAŁU NA DWA RZĘDY ---

  // Podziel tablicę na pół (pierwsze 5 sekcji i reszta)
  const splitIndex = 5;
  const row1Sections = toolbarSections.slice(0, splitIndex);
  const row2Sections = toolbarSections.slice(splitIndex);

  const row1Html = renderRowHTML(row1Sections);
  const row2Html = renderRowHTML(row2Sections);

  // Zwracamy strukturę z dwoma divami .toolbar-row
  return `
                <div class="toolbar-container">
                    <div class="toolbar-row top-row btn-bg">
                        ${row1Html}
                    </div>
                    <div class="toolbar-row bottom-row btn-bg">
                        ${row2Html}
                    </div>
                </div>
                `;
}

// === MODALS GENERATOR ===
function generateModals() {
  // Ograniczenie do jednego returna (string trzymany osobno) nie wydzielone do oddzielnych funkcji,
  // by uprościć generator - ale ewentualnie warto by to rozbić na mniejsze funkcje.
  // Tu refaktor: nie zmieniamy struktury, bo generator modali jest już zoptymalizowany na czytelność,
  // a posiadanie HTML w jednym miejscu upraszcza przeglądanie i utrzymanie.
  // Dalsza optymalizacja to tylko podział na funkcje pomocnicze, co nie jest wymagane.
  return `
                <!-- Confirmation Modal -->
                <div id="confirmModal" class="modal-overlay">
                    <div class="modal-content">
                        <div class="modal-body">
                            <div class="modal-icon">
                                <i class="fa-solid fa-triangle-exclamation" style="color: var(--danger-color);"></i>
                            </div>
                            <h2 class="modal-title" style="justify-content: center;">Potwierdź akcję</h2>
                            <p class="modal-message">
                                Czy na pewno chcesz wyczyścić cały edytor?<br>Ta akcja jest nieodwracalna.
                            </p>
                        </div>
                        <div class="modal-buttons">
                            <div class="modal-buttons-down btn-bg">
                                <button class="modal-button secondary" onclick="hideConfirmModal()">Anuluj</button>
                                <button class="modal-button primary" onclick="confirmAction()">Wyczyść</button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Icons Modal -->
                <div id="iconsModal" class="modal-overlay">
                    <div class="modal-content" style="max-width: 600px;">
                        <div class="modal-header">
                            <h2 class="modal-title">
                                <i class="fa-solid fa-icons"></i>
                                Ikony i Emotki
                            </h2>
                            <div class="btn-bg">
                                <button class="modal-button-close" onclick="hideIconsModal()" title="Zamknij">&times;</button>
                            </div>
                        </div>
                        <div class="modal-body">
                            <p class="modal-message" style="margin-top: 0;">Wybierz ikonę lub emotkę do wstawienia:</p>
                            ${generateIconsContent()}
                        </div>
                        <div class="modal-buttons">
                            <div class="modal-buttons-down btn-bg">
                            <button class="modal-button secondary" onclick="hideIconsModal()">Zamknij</button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Image Modal -->
                <div id="imageModal" class="modal-overlay">
                    <div class="modal-content" style="max-width: 500px;">
                        <div class="modal-header">
                            <h2 class="modal-title">
                                <i class="fa-solid fa-image"></i>
                                Dodaj obraz
                            </h2>
                            <div class="btn-bg">
                                <button class="modal-button-close" onclick="hideImageModal()" title="Zamknij">&times;</button>
                            </div>
                        </div>
                        <div class="modal-body">
                            <!-- Image Source Selection -->
                            <div class="image-source-tabs btn-bg btn-bg-full" style="margin-bottom: 1rem;">
                                <button class="image-tab active" data-tab="url" onclick="switchImageTab('url')">
                                    <i class="fa-solid fa-link"></i> URL obrazu
                                </button>
                                <button class="image-tab" data-tab="local" onclick="switchImageTab('local')">
                                    <i class="fa-solid fa-upload"></i> Lokalny plik
                                </button>
                            </div>

                            <!-- URL Input Section -->
                            <div id="urlSection" class="format-input-section">
                                <div class="format-label-row">
                                    <label for="imageUrl" class="format-label">
                                        <i class="fa-solid fa-link"></i> URL obrazu:
                                    </label>
                                    <div class="btn-bg">
                                        <button class="paste-btn" onclick="pasteImageFromClipboard()" title="Wklej ze schowka">
                                            <i class="fa-solid fa-paste"></i>
                                        </button>
                                    </div>
                                </div>
                                <input type="url" id="imageUrl" class="styled-input" placeholder="https://example.com/obraz.jpg" />
                            </div>

                            <!-- Local File Section -->
                            <div id="localSection" class="format-input-section" style="display: none;">
                                <label for="imageFile" class="format-label">
                                    <i class="fa-solid fa-upload"></i> Wybierz plik obrazu:
                                </label>
                                <input type="file" id="imageFile" class="styled-input" accept="image/*" onchange="handleLocalImageSelect()" />
                                <div class="file-info" id="fileInfo" style="margin-top: 0.5rem; font-size: 0.875rem; color: var(--text-muted); display: none;">
                                    <i class="fa-solid fa-info-circle"></i> <span id="fileName"></span> (<span id="fileSize"></span>)
                                </div>
                            </div>

                            <!-- Alt Text (common for both) -->
                            <div class="format-input-section" style="margin-top: 1rem;">
                                <label for="imageAlt" class="format-label">
                                    <i class="fa-solid fa-comment"></i> Opis obrazu (alt text):
                                </label>
                                <input type="text" id="imageAlt" class="styled-input" placeholder="Opisz co znajduje się na obrazie..." />
                            </div>
                            <div class="image-preview-section">
                                <div id="imagePreview" style="color: var(--text-muted);"></div>
                            </div>
                        </div>
                        <div class="modal-buttons">
                            <div class="modal-buttons-down btn-bg">
                            <button class="modal-button secondary" onclick="clearImageForm()">
                                <i class="fa-solid fa-eraser"></i> Wyczyść
                            </button>
                            <button class="modal-button primary" onclick="insertImage()">
                                <i class="fa-solid fa-plus"></i> Dodaj obraz
                            </button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- PNG Export Options Modal -->
                <div id="pngExportModal" class="modal-overlay">
                    <div class="modal-content" style="max-width: 400px;">
                        <div class="modal-body">
                            <div class="modal-icon" style="color: var(--highlight-color);">
                                <i class="fa-solid fa-download"></i>
                            </div>
                            <h2 class="modal-title" style="justify-content: center;">Zapisz PNG</h2>
                            <p class="modal-message">Wybierz sposób zapisania obrazu:</p>
                            <div class="png-export-options btn-bg btn-bg-col">
                                <button class="png-export-option" onclick="handlePngExport('download')">
                                    <i class="fa-solid fa-download" style="color: var(--highlight-color); font-size: 1.35rem;"></i>
                                    <div style="text-align: left;">
                                        <div style="font-weight: 700; color: var(--text-color);">Pobierz plik</div>
                                        <div style="font-size: 0.8rem; color: var(--text-muted);">Zapisz PNG na dysku</div>
                                    </div>
                                </button>
                                <button class="png-export-option" onclick="handlePngExport('newtab')">
                                    <i class="fa-solid fa-arrow-up-right-from-square" style="color: var(--highlight-color); font-size: 1.35rem;"></i>
                                    <div style="text-align: left;">
                                        <div style="font-weight: 700; color: var(--text-color);">Otwórz w nowej zakładce</div>
                                        <div style="font-size: 0.8rem; color: var(--text-muted);">Podgląd i opcje</div>
                                    </div>
                                </button>
                            </div>
                        </div>
                        <div class="modal-buttons">
                            <div class="modal-buttons-down btn-bg">
                            <button class="modal-button secondary" onclick="hidePngExportModal()">Anuluj</button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- PNG Preview & Options Modal -->
                <div id="pngPreviewModal" class="modal-overlay">
                    <div class="modal-content" style="max-width: 550px;">
                        <div class="modal-header">
                            <h2 class="modal-title">
                                <i class="fa-solid fa-arrow-up-right-from-square"></i>
                                Opcje otwierania w nowej karcie
                            </h2>
                            <div class="btn-bg">
                                <button class="modal-button-close" onclick="hidePngPreviewModal()" title="Zamknij">&times;</button>
                            </div>
                        </div>
                        <div class="modal-body">
                            <div class="png-preview-container">
                                <img id="pngPreviewImage" alt="Podgląd grafiki">
                            </div>
                            <div class="format-options" style="margin-top: 1rem;">
                                <div class="format-options-title" style="margin-bottom: 0.5rem;">
                                    <i class="fa-solid fa-cog"></i> Ustawienia
                                </div>
                                <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 1rem; align-items: center; margin-bottom: 1rem;">
                                    <div>
                                        <label for="pngWidth" class="format-label">Szerokość (px):</label>
                                        <input type="number" id="pngWidth" class="styled-input">
                                    </div>
                                    <div>
                                        <label for="pngHeight" class="format-label">Wysokość (px):</label>
                                        <input type="number" id="pngHeight" class="styled-input">
                                    </div>
                                    <label class="format-option" style="padding-top: 1.5rem;">
                                        <input type="checkbox" id="pngAspectRatio" checked>
                                            <span>Zachowaj proporcje</span>
                                    </label>
                                </div>
                                <div>
                                    <label for="pngBgColor" class="format-label">Kolor tła nowej karty:</label>
                                    <input type="color" id="pngBgColor" value="#ffffff" class="styled-input" style="padding: 0.25rem; height: 40px;">
                                </div>
                            </div>
                        </div>
                        <div class="modal-buttons">
                            <div class="modal-buttons-down btn-bg">
                            <button class="modal-button secondary" onclick="hidePngPreviewModal()">Anuluj</button>
                                <button class="modal-button primary" onclick="openImageInNewTabWithOptions()">
                                    <i class="fa-solid fa-external-link-alt"></i> Otwórz
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Table Generator Modal -->
                <div id="tableModal" class="modal-overlay">
                    <div class="modal-content" style="max-width: 600px;">
                        <div class="modal-header">
                            <h2 class="modal-title">
                                <i class="fa-solid fa-table"></i>
                                Generator tabel
                            </h2>
                            <div class="btn-bg">
                                <button class="modal-button-close" onclick="hideTableModal()" title="Zamknij">&times;</button>
                            </div>
                        </div>
                        <div class="modal-body">
                            <div class="btn-bg btn-bg-full" style="margin-bottom: 1rem;">
                                <button id="tabBasic" class="table-tab active" style="flex: 1;" onclick="switchTableTab('basic')">
                                    <i class="fa-solid fa-table"></i> Podstawowa
                                </button>
                                <button id="tabFromText" class="table-tab" style="flex: 1;" onclick="switchTableTab('fromtext')">
                                    <i class="fa-solid fa-file-text"></i> Z tekstu
                                </button>
                            </div>
                            <div id="basicTableOptions" class="table-option-panel">
                                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1rem;">
                                    <div>
                                        <label class="format-label">Kolumny:</label>
                                        <input type="number" id="tableColumns" value="3" min="1" max="10" class="styled-input">
                                    </div>
                                    <div>
                                        <label class="format-label">Wiersze:</label>
                                        <input type="number" id="tableRows" value="3" min="1" max="20" class="styled-input">
                                    </div>
                                </div>
                                <label class="format-option" style="padding-left: 0;">
                                    <input type="checkbox" id="tableHeader" checked>
                                        <span>Dodaj nagłówek</span>
                                </label>
                            </div>
                            <div id="textTableOptions" class="table-option-panel" style="display: none;">
                                <p class="modal-message" style="text-align: left; margin-top: 0; padding: 0 0 0.5rem 0;">Wklej tekst do przekształcenia:</p>
                                <textarea id="textToTable" class="styled-input" style="height: 150px; resize: vertical;" placeholder="Wklej tekst tutaj. Każdy wiersz zostanie przekształcony w wiersz tabeli.&#10;Przykład:&#10;Nazwa | Wiek | Miasto&#10;Jan | 25 | Warszawa&#10;Anna | 30 | Kraków"></textarea>
                                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-top: 1rem;">
                                    <div>
                                        <label class="format-label">Separator:</label>
                                        <select id="textSeparator" class="styled-input">
                                            <option value="|">Pionowa kreska (|)</option>
                                            <option value=",">Przecinek (,)</option>
                                            <option value=";">Średnik (;)</option>
                                            <option value="\\t">Tab</option>
                                            <option value=" ">Spacja</option>
                                            <option value="auto">Automatycznie</option>
                                        </select>
                                    </div>
                                    <div style="align-self: end;">
                                        <label class="format-option">
                                            <input type="checkbox" id="textTableHeader" checked>
                                                <span>Pierwszy to nagłówek</span>
                                        </label>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="modal-buttons">
                            <div class="modal-buttons-down btn-bg">
                            <button class="modal-button secondary" onclick="hideTableModal()">Anuluj</button>
                            <button class="modal-button primary" onclick="generateTable()">
                                <i class="fa-solid fa-plus"></i> Wstaw tabelę
                            </button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Format Text Modal -->
                <div id="formatModal" class="modal-overlay">
                    <div class="modal-content" style="max-width: 600px;">
                        <div class="modal-header">
                            <h2 class="modal-title">
                                <i class="fa-solid fa-wand-magic-sparkles"></i>
                                Inteligentne formatowanie
                            </h2>
                            <div class="btn-bg">
                                <button class="modal-button-close" onclick="hideFormatModal()" title="Zamknij">&times;</button>
                            </div>
                        </div>
                        <div class="modal-body">
                            <div class="format-input-section" style="margin-top: 0;">
                                <div class="format-label-row">
                                    <label for="formatTextArea" class="format-label">
                                        <i class="fa-solid fa-clipboard"></i> Tekst do przekształcenia:
                                    </label>
                                    <div class="btn-bg">
                                        <button class="paste-btn" onclick="pasteFromClipboard()" title="Wklej ze schowka">
                                            <i class="fa-solid fa-paste"></i>
                                        </button>
                                    </div>
                                </div>
                                <textarea id="formatTextArea" class="styled-input" style="min-height: 150px; resize: vertical;" placeholder="Wklej tutaj swój tekst..."></textarea>
                            </div>
                            <div class="format-options">
                                <div class="format-options-title">
                                    <i class="fa-solid fa-cog"></i> Opcje formatowania:
                                </div>
                                <label class="format-option">
                                    <input type="checkbox" id="autoHeaders" checked>
                                        <span>Automatyczne nagłówki (rozpoznaje instrukcje i procedury)</span>
                                </label>
                                <label class="format-option">
                                    <input type="checkbox" id="autoBold" checked>
                                        <span>Pogrubianie ważnych elementów (słowa kluczowe, liczby, kwoty)</span>
                                </label>
                                <label class="format-option">
                                    <input type="checkbox" id="autoLists" checked>
                                        <span>Przekształcanie list (1., a), •, - → lista)</span>
                                </label>
                                <label class="format-option">
                                    <input type="checkbox" id="autoSteps" checked>
                                        <span>Inteligentne kroki (1. Tytuł - opis → [#1] Tytuł | opis)</span>
                                </label>
                                <label class="format-option">
                                    <input type="checkbox" id="autoInfo" checked>
                                        <span>Ramki informacyjne (UWAGA:, **ważne** → [INFO])</span>
                                </label>
                            </div>
                        </div>
                        <div class="modal-buttons">
                            <div class="modal-buttons-down btn-bg">
                            <button class="modal-button secondary" onclick="loadTestText()">
                                <i class="fa-solid fa-flask"></i> Test
                            </button>
                            <button class="modal-button secondary" onclick="clearFormatTextArea()">
                                <i class="fa-solid fa-eraser"></i> Wyczyść
                            </button>
                            <button class="modal-button primary" onclick="formatText()">
                                <i class="fa-solid fa-magic-wand-sparkles"></i> Przekształć i wklej
                            </button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Advanced Text Transform Modal -->
                <div id="advancedTransformModal" class="modal-overlay">
                    <div class="modal-content" style="max-width: 650px;">
                        <div class="modal-header">
                            <h2 class="modal-title">
                                <i class="fa-solid fa-gears"></i>
                                Zaawansowane przekształcenia tekstu
                            </h2>
                            <div class="btn-bg">
                                <button class="modal-button-close" onclick="hideAdvancedTransformModal()" title="Zamknij">&times;</button>
                            </div>
                        </div>
                        <div class="modal-body">
                            <div class="format-input-section" style="margin-top: 0;">
                                <div class="format-label-row">
                                    <label for="transformTextArea" class="format-label">
                                        <i class="fa-solid fa-clipboard"></i> Tekst do przekształcenia:
                                    </label>
                                    <div class="btn-bg">
                                        <button class="paste-btn" onclick="pasteToTransformArea()" title="Wklej ze schowka">
                                            <i class="fa-solid fa-paste"></i>
                                        </button>
                                    </div>
                                </div>
                                <textarea id="transformTextArea" class="styled-input" style="min-height: 120px; resize: vertical;" placeholder="Wklej tutaj tekst do przekształcenia..."></textarea>
                            </div>

                            <div class="format-options">
                                <div class="format-options-title">
                                    <i class="fa-solid fa-tools"></i> Dostępne przekształcenia:
                                </div>

                                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
                                    <div>
                                        <h4 style="margin: 0.5rem 0; color: var(--highlight-color); font-size: 0.85rem; text-transform: uppercase;"><i class="fa-solid fa-pen"></i> Podstawowe</h4>
                                        <div class="btn-bg btn-bg-col">
                                            <button class="modal-button secondary" style="width: 100%;" onclick="applyTransform('reverse')">
                                                <i class="fa-solid fa-arrows-rotate"></i> Odwróć tekst
                                            </button>
                                            <button class="modal-button secondary" style="width: 100%;" onclick="applyTransform('removeSpaces')">
                                                <i class="fa-solid fa-compress"></i> Usuń spacje
                                            </button>
                                            <button class="modal-button secondary" style="width: 100%;" onclick="applyTransform('removeEmptyLines')">
                                                <i class="fa-solid fa-minus"></i> Usuń puste linie
                                            </button>
                                            <button class="modal-button secondary" style="width: 100%;" onclick="applyTransform('trimLines')">
                                                <i class="fa-solid fa-scissors"></i> Przytnij linie
                                            </button>
                                        </div>
                                    </div>

                                    <div>
                                        <h4 style="margin: 0.5rem 0; color: var(--highlight-color); font-size: 0.85rem; text-transform: uppercase;"><i class="fa-solid fa-arrows-rotate"></i> Zaawansowane</h4>
                                        <div class="btn-bg btn-bg-col">
                                            <button class="modal-button secondary" style="width: 100%;" onclick="applyTransform('removeDuplicates')">
                                                <i class="fa-solid fa-layer-group"></i> Usuń duplikaty
                                            </button>
                                            <button class="modal-button secondary" style="width: 100%;" onclick="applyTransform('sortAsc')">
                                                <i class="fa-solid fa-arrow-down-a-z"></i> Sortuj A-Z
                                            </button>
                                            <button class="modal-button secondary" style="width: 100%;" onclick="applyTransform('sortDesc')">
                                                <i class="fa-solid fa-arrow-up-z-a"></i> Sortuj Z-A
                                            </button>
                                            <button class="modal-button secondary" style="width: 100%;" onclick="applyTransform('shuffle')">
                                                <i class="fa-solid fa-shuffle"></i> Losowa kolejność
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                <div style="margin-top: 1rem;">
                                    <h4 style="margin: 0.5rem 0; color: var(--highlight-color); font-size: 0.85rem; text-transform: uppercase;"><i class="fa-solid fa-font"></i> Znaki specjalne</h4>
                                    <div class="btn-bg btn-bg-full" style="display: grid; grid-template-columns: 1fr 1fr 1fr;">
                                        <button class="modal-button secondary" onclick="applyTransform('removeAccents')">
                                            <i class="fa-solid fa-language"></i> Usuń akcenty
                                        </button>
                                        <button class="modal-button secondary" onclick="applyTransform('toSlug')">
                                            <i class="fa-solid fa-link"></i> Do URL (slug)
                                        </button>
                                        <button class="modal-button secondary" onclick="applyTransform('numberLines')">
                                            <i class="fa-solid fa-list-ol"></i> Numeruj linie
                                        </button>
                                    </div>
                                </div>

                                <div style="margin-top: 1rem;">
                                    <h4 style="margin: 0.5rem 0; color: var(--highlight-color); font-size: 0.85rem; text-transform: uppercase;"><i class="fa-solid fa-chart-simple"></i> Statystyki</h4>
                                    <div id="transformStats" style="background: var(--card-bg); padding: 0.75rem; border: 1px solid var(--border-color); border-radius: var(--border-radius-sm); font-family: monospace; font-size: 0.85rem;">
                                        Wklej tekst, aby zobaczyć statystyki...
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="modal-buttons">
                            <div class="modal-buttons-down btn-bg">
                            <button class="modal-button secondary" onclick="clearTransformArea()">
                                <i class="fa-solid fa-eraser"></i> Wyczyść
                            </button>
                            <button class="modal-button secondary" onclick="loadSelectedTextToTransform()">
                                <i class="fa-solid fa-download"></i> Załaduj zaznaczony
                            </button>
                            <button class="modal-button primary" onclick="insertTransformedText()">
                                <i class="fa-solid fa-plus"></i> Wstaw do edytora
                            </button>
                            </div>
                        </div>
                    </div>
                </div>
                `;
}

// === ICONS CONTENT GENERATOR ===
// Kategorie i przyciski z własnymi kolorami akcentów via kolory roota CSS
function generateIconsContent() {
  // Mapuj każdą kategorię do koloru (root var)
  const categories = [
    {
      title: "📊 Biznes & Praca",
      color: "var(--cat-biznes)", // np. zadeklaruj w :root --cat-biznes:#a865da;
      icons: [
        { fa: "fa-briefcase", title: "Teczka" },
        { fa: "fa-chart-line", title: "Wykres" },
        { fa: "fa-target", title: "Cel" },
        { fa: "fa-lightbulb", title: "Pomysł" },
        { fa: "fa-trophy", title: "Trofeum" },
        { fa: "fa-users", title: "Zespół" },
        { fa: "fa-clock", title: "Czas" },
        { fa: "fa-dollar-sign", title: "Pieniądze" },
      ],
    },
    {
      title: "💻 Technologia",
      color: "var(--cat-tech)", // --cat-tech:#4fd7ef;
      icons: [
        { fa: "fa-laptop", title: "Laptop" },
        { fa: "fa-mobile-screen", title: "Telefon" },
        { fa: "fa-cloud", title: "Chmura" },
        { fa: "fa-database", title: "Baza danych" },
        { fa: "fa-code", title: "Kod" },
        { fa: "fa-rocket", title: "Start" },
        { fa: "fa-wifi", title: "WiFi" },
        { fa: "fa-bug", title: "Bug" },
      ],
    },
    {
      title: "📞 Komunikacja",
      color: "var(--cat-comm)", // --cat-comm:#56be91;
      icons: [
        { fa: "fa-envelope", title: "Email" },
        { fa: "fa-phone", title: "Telefon" },
        { fa: "fa-comment", title: "Komentarz" },
        { fa: "fa-bell", title: "Powiadomienie" },
        { fa: "fa-share", title: "Udostępnij" },
        { fa: "fa-microphone", title: "Mikrofon" },
        { fa: "fa-video", title: "Wideo" },
        { fa: "fa-paper-plane", title: "Wyślij" },
      ],
    },
    {
      title: "😊 Emotki Unicode",
      color: "var(--cat-emotki)", // --cat-emotki:#fbbf24;
      icons: [
        { unicode: "😀", title: "Uśmiech" },
        { unicode: "😊", title: "Radość" },
        { unicode: "😂", title: "Śmiech" },
        { unicode: "🤔", title: "Myślenie" },
        { unicode: "😎", title: "Cool" },
        { unicode: "👍", title: "Kciuk w górę" },
        { unicode: "👎", title: "Kciuk w dół" },
        { unicode: "❤️", title: "Serce" },
        { unicode: "⭐", title: "Gwiazda" },
        { unicode: "🎉", title: "Świętowanie" },
      ],
    },
    {
      title: "⬆️ Strzałki & Symbole",
      color: "var(--cat-symbols)", // --cat-symbols:#ed993a;
      icons: [
        { unicode: "→", title: "Strzałka prawo" },
        { unicode: "←", title: "Strzałka lewo" },
        { unicode: "↑", title: "Strzałka góra" },
        { unicode: "↓", title: "Strzałka dół" },
        { unicode: "⇒", title: "Podwójna strzałka" },
        { unicode: "●", title: "Koło" },
        { unicode: "■", title: "Kwadrat" },
        { unicode: "▲", title: "Trójkąt" },
        { unicode: "★", title: "Gwiazda" },
        { unicode: "+", title: "Plus" },
      ],
    },
  ];

  // Renderuj kategorie, akcentując border-top i ikonę kolorem kategorii (root var z :root)
  return `
                <div class="icons-container">
                    ${categories
                      .map(
                        (cat) => `
                <div class="icons-category" style="border-top: 3px solid ${cat.color}">
                    <h4 class="category-title" style="color:${cat.color}">${cat.title}</h4>
                    <div class="icons-grid btn-bg">
                    ${cat.icons
                      .map((icon) => {
                        if (icon.fa) {
                          // Font Awesome icons
                          let faClass = `fa-solid ${icon.fa}`;
                          // wstaw inline style na kolor ikony
                          return `<button class="icon-btn" data-icon="<i class=&quot;${faClass}&quot;&gt;&lt;/i&gt;" title="${icon.title}">
                                    <i class="${faClass}" style="color:${cat.color}"></i>
                                </button>`;
                        } else {
                          // Unicode icons/emotki
                          return `<button class="icon-btn" data-icon="${icon.unicode}" title="${icon.title}" style="color:${cat.color}">${icon.unicode}</button>`;
                        }
                      })
                      .join("")}
                    </div>
                </div>
            `,
                      )
                      .join("")}
                </div>
                `;
}

// === INITIALIZATION ===
function initializeComponents() {
  // Generate toolbar
  const toolbarContainer = document.querySelector(".editor-area");
  if (toolbarContainer) {
    const existingToolbar = toolbarContainer.querySelector(".toolbar");
    if (existingToolbar) {
      existingToolbar.innerHTML = generateToolbar()
        .trim()
        .replace(/^<div class="toolbar">|<\/div>$/g, "");
    }
  }

  // Generate modals
  const body = document.body;
  const modalsHTML = generateModals();
  body.insertAdjacentHTML("beforeend", modalsHTML);
}

// Auto-initialize when DOM is loaded
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeComponents);
} else {
  initializeComponents();
}
