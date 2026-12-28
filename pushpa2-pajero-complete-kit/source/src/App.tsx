import { useCallback, useEffect, useRef, useState } from 'react';
import { PajeroSceneController } from './pajero/PajeroScene';
import { InteractivePartId } from './pajero/buildPajero';
import { INITIAL_RIG_STATE, PajeroRigState } from './pajero/types';
import { ControlDock, ExportKind } from './components/ControlDock';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<PajeroSceneController | null>(null);

  const [rigState, setRigState] = useState<PajeroRigState>(INITIAL_RIG_STATE);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [exportBusy, setExportBusy] = useState<ExportKind | null>(null);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const handleInteractiveToggle = useCallback((part: InteractivePartId) => {
    setRigState((prev) => {
      switch (part) {
        case 'frontLeftDoor':
          return { ...prev, frontLeftDoorOpen: !prev.frontLeftDoorOpen };
        case 'frontRightDoor':
          return { ...prev, frontRightDoorOpen: !prev.frontRightDoorOpen };
        case 'rearLeftDoor':
          return { ...prev, rearLeftDoorOpen: !prev.rearLeftDoorOpen };
        case 'rearRightDoor':
          return { ...prev, rearRightDoorOpen: !prev.rearRightDoorOpen };
        case 'hood':
          return { ...prev, hoodOpen: !prev.hoodOpen };
        case 'tailgate':
          return { ...prev, tailgateOpen: !prev.tailgateOpen };
        default:
          return prev;
      }
    });
  }, []);

  // Initialize Three.js WebGL scene once inside isolated mount container
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const controller = new PajeroSceneController(
      container,
      handleInteractiveToggle,
      (lost) => setContextLost(lost)
    );
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, [handleInteractiveToggle]);

  // Sync React state updates into live Three.js rig smoothly without rebuilding scene
  useEffect(() => {
    controllerRef.current?.updateState(rigState);
  }, [rigState]);

  // Keyboard shortcut 'H' to toggle Cinema / Zen Mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handlePatch = useCallback((patch: Partial<PajeroRigState>) => {
    setRigState((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleReset = useCallback(() => {
    setRigState({ ...INITIAL_RIG_STATE });
    controllerRef.current?.goToPreset('hero');
  }, []);

  const handleExport = useCallback(async (kind: ExportKind) => {
    const controller = controllerRef.current;
    if (!controller) return;
    setExportBusy(kind);
    setExportMessage(null);
    try {
      if (kind === 'glb') {
        await controller.exportGLB();
        setExportMessage('Downloaded pushpa2-mitsubishi-pajero.glb');
      } else if (kind === 'gltf') {
        await controller.exportGLTF();
        setExportMessage('Downloaded pushpa2-mitsubishi-pajero.gltf');
      } else if (kind === 'textures') {
        await controller.exportTextures();
        setExportMessage('Downloaded pushpa2-pajero-textures.zip');
      } else if (kind === 'source') {
        await controller.exportSource();
        setExportMessage('Downloaded pushpa2-pajero-source.zip');
      } else {
        await controller.exportCompleteKit();
        setExportMessage('Downloaded pushpa2-pajero-complete-kit.zip');
      }
    } catch {
      setExportMessage('Export failed. Please try again.');
    } finally {
      setExportBusy(null);
    }
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#121316]">
      {/* Dedicated Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Minimal Top-Left Brand Heading (zero pills, zero backdrop-blur) */}
      <header className="pointer-events-none fixed top-5 left-6 z-10">
        <h1
          className="text-2xl sm:text-3xl font-bold tracking-tight text-[#f4f1ec] leading-none"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Mitsubishi Pajero
        </h1>
        <p className="mt-1 text-xs text-[#b7b3ab] flex items-center gap-1.5">
          <span>Pushpa 2: The Rule Edition</span>
          <span aria-hidden="true">·</span>
          <span>AP 07 19 6665</span>
        </p>
      </header>

      {/* Graceful WebGL Context Loss Banner */}
      {contextLost && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#121316]/90">
          <div className="rounded-lg border border-white/10 bg-[#1a1c22] px-6 py-4 text-center">
            <p className="text-sm font-medium text-white">Graphics context paused</p>
            <p className="mt-1 text-xs text-[#a8a49c]">
              Restoring the 3D scene automatically.
            </p>
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock */}
      <ControlDock
        state={rigState}
        onChange={handlePatch}
        onReset={handleReset}
        onExport={handleExport}
        exportBusy={exportBusy}
        exportMessage={exportMessage}
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((v) => !v)}
      />
    </div>
  );
}
