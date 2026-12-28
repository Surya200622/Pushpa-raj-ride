import { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  DoorOpen,
  Download,
  Gauge,
  RotateCcw,
  Sun,
} from 'lucide-react';
import { CameraPreset, DriveMode, LightingMood, PajeroRigState } from '../pajero/types';

export type ExportKind = 'glb' | 'gltf' | 'textures' | 'source' | 'bundle';

type DockTab = 'views' | 'rig' | 'lights' | 'drive' | 'export';

interface ControlDockProps {
  state: PajeroRigState;
  onChange: (patch: Partial<PajeroRigState>) => void;
  onReset: () => void;
  onExport: (kind: ExportKind) => void;
  exportBusy: ExportKind | null;
  exportMessage: string | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

const VIEW_OPTIONS: { id: CameraPreset; label: string }[] = [
  { id: 'hero', label: '3/4 Front' },
  { id: 'front', label: 'Front' },
  { id: 'left', label: 'Left Side' },
  { id: 'rear', label: 'Rear' },
  { id: 'right', label: 'Right Side' },
  { id: 'interior', label: 'Interior' },
  { id: 'engine', label: 'Engine Bay' },
];

const LIGHTING_OPTIONS: { id: LightingMood; label: string }[] = [
  { id: 'studio', label: 'Studio' },
  { id: 'sunset', label: 'Golden Hour' },
  { id: 'night', label: 'Night' },
];

const DRIVE_OPTIONS: { id: DriveMode; label: string }[] = [
  { id: 'parked', label: 'Parked' },
  { id: 'idle', label: 'Engine Idle' },
  { id: 'drive', label: 'Drive' },
];

export function ControlDock({
  state,
  onChange,
  onReset,
  onExport,
  exportBusy,
  exportMessage,
  collapsed,
  onToggleCollapse,
}: ControlDockProps) {
  const [activeTab, setActiveTab] = useState<DockTab>('views');

  const allDoorsOpen =
    state.frontLeftDoorOpen &&
    state.frontRightDoorOpen &&
    state.rearLeftDoorOpen &&
    state.rearRightDoorOpen;

  const toggleBtnClass = (active: boolean) =>
    `px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
      active
        ? 'bg-[#c92a2a] text-white'
        : 'bg-white/[0.07] text-[#d9d6d0] hover:bg-white/[0.14]'
    }`;

  return (
    <div
      className="fixed bottom-4 left-1/2 z-20 flex flex-col items-center pointer-events-none"
      style={{
        transform: collapsed ? 'translate(-50%, calc(100% - 34px))' : 'translate(-50%, 0)',
        transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
        maxWidth: 'min(920px, 95vw)',
        width: '100%',
      }}
    >
      {/* Collapse / Expand Handle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        className="pointer-events-auto mb-1 flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/10 bg-[#14151a]/95 px-3.5 py-1 text-xs font-medium text-[#d4d1cb] hover:text-white cursor-pointer whitespace-nowrap"
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" />
            <span>Show Controls</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" />
            <span>Hide Controls</span>
          </>
        )}
      </button>

      {/* Main Unified Solid Dock (no backdrop-blur over WebGL) */}
      <div className="pointer-events-auto w-full rounded-xl border border-white/10 bg-[#14151a]/95 px-4 py-3 shadow-2xl">
        {/* Top Row: Tab Switchers & Reset */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-2.5 mb-2.5">
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'views', label: 'Views', icon: Camera },
                { id: 'rig', label: 'Open & Rig', icon: DoorOpen },
                { id: 'lights', label: 'Lights & Scene', icon: Sun },
                { id: 'drive', label: 'Drive & Physics', icon: Gauge },
                { id: 'export', label: 'Export', icon: Download },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-white text-[#121316]'
                      : 'text-[#b7b4ae] hover:text-white hover:bg-white/[0.07]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-xs text-[#9c9992]">
            <span className="hidden sm:inline whitespace-nowrap">
              Click doors, hood, or tailgate in 3D
            </span>
            <button
              type="button"
              onClick={onReset}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-[#d4d1cb] hover:text-white hover:bg-white/[0.09] cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Active Tab Controls */}
        {activeTab === 'views' && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {VIEW_OPTIONS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onChange({ cameraPreset: v.id, turnaroundMode: false })}
                  className={toggleBtnClass(state.cameraPreset === v.id)}
                >
                  {v.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onChange({ turnaroundMode: !state.turnaroundMode })}
              className={toggleBtnClass(state.turnaroundMode)}
            >
              {state.turnaroundMode ? 'Stop Orbit' : 'Auto Orbit'}
            </button>
          </div>
        )}

        {activeTab === 'rig' && (
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onChange({
                    frontLeftDoorOpen: !allDoorsOpen,
                    frontRightDoorOpen: !allDoorsOpen,
                    rearLeftDoorOpen: !allDoorsOpen,
                    rearRightDoorOpen: !allDoorsOpen,
                  })
                }
                className={toggleBtnClass(allDoorsOpen)}
              >
                {allDoorsOpen ? 'Close All Doors' : 'Open All Doors'}
              </button>
              <button
                type="button"
                onClick={() => onChange({ frontLeftDoorOpen: !state.frontLeftDoorOpen })}
                className={toggleBtnClass(state.frontLeftDoorOpen)}
              >
                Front Left
              </button>
              <button
                type="button"
                onClick={() => onChange({ frontRightDoorOpen: !state.frontRightDoorOpen })}
                className={toggleBtnClass(state.frontRightDoorOpen)}
              >
                Front Right
              </button>
              <button
                type="button"
                onClick={() => onChange({ rearLeftDoorOpen: !state.rearLeftDoorOpen })}
                className={toggleBtnClass(state.rearLeftDoorOpen)}
              >
                Rear Left
              </button>
              <button
                type="button"
                onClick={() => onChange({ rearRightDoorOpen: !state.rearRightDoorOpen })}
                className={toggleBtnClass(state.rearRightDoorOpen)}
              >
                Rear Right
              </button>
              <button
                type="button"
                onClick={() => onChange({ hoodOpen: !state.hoodOpen })}
                className={toggleBtnClass(state.hoodOpen)}
              >
                Hood
              </button>
              <button
                type="button"
                onClick={() => onChange({ tailgateOpen: !state.tailgateOpen })}
                className={toggleBtnClass(state.tailgateOpen)}
              >
                Tailgate
              </button>
              <button
                type="button"
                onClick={() => onChange({ windowsDown: !state.windowsDown })}
                className={toggleBtnClass(state.windowsDown)}
              >
                Windows
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-1 text-xs text-[#cfccc5]">
              <label className="flex items-center gap-2.5 flex-1 min-w-[180px]">
                <span className="whitespace-nowrap text-[#a8a49c]">Exploded View</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={state.explodedAmount}
                  onChange={(e) => onChange({ explodedAmount: parseFloat(e.target.value) })}
                  className="pajero-slider flex-1"
                />
                <span className="font-mono tabular-nums w-9 text-right">
                  {Math.round(state.explodedAmount * 100)}%
                </span>
              </label>

              <label className="flex items-center gap-2.5 flex-1 min-w-[180px]">
                <span className="whitespace-nowrap text-[#a8a49c]">Suspension Lift</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={state.suspensionLift}
                  onChange={(e) => onChange({ suspensionLift: parseFloat(e.target.value) })}
                  className="pajero-slider flex-1"
                />
                <span className="font-mono tabular-nums w-12 text-right">
                  +{Math.round(state.suspensionLift * 140)}mm
                </span>
              </label>
            </div>
          </div>
        )}

        {activeTab === 'lights' && (
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChange({ headlightsOn: !state.headlightsOn })}
                className={toggleBtnClass(state.headlightsOn)}
              >
                Headlights
              </button>
              <button
                type="button"
                onClick={() => onChange({ roofLightsOn: !state.roofLightsOn })}
                className={toggleBtnClass(state.roofLightsOn)}
              >
                Roof Spotlights
              </button>
              <button
                type="button"
                onClick={() => onChange({ hazardsOn: !state.hazardsOn })}
                className={toggleBtnClass(state.hazardsOn)}
              >
                Hazards
              </button>
              <button
                type="button"
                onClick={() => onChange({ wipersOn: !state.wipersOn })}
                className={toggleBtnClass(state.wipersOn)}
              >
                Wipers
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {LIGHTING_OPTIONS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChange({ lightingMood: m.id })}
                  className={toggleBtnClass(state.lightingMood === m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'drive' && (
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5">
              {DRIVE_OPTIONS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onChange({ driveMode: d.id })}
                  className={toggleBtnClass(state.driveMode === d.id)}
                >
                  {d.label}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2.5 flex-1 min-w-[160px] text-xs text-[#cfccc5]">
              <span className="whitespace-nowrap text-[#a8a49c]">Steering</span>
              <input
                type="range"
                min={-1}
                max={1}
                step={0.01}
                value={state.steeringAngle}
                onChange={(e) => onChange({ steeringAngle: parseFloat(e.target.value) })}
                className="pajero-slider flex-1"
              />
              <span className="font-mono tabular-nums w-10 text-right">
                {Math.round(state.steeringAngle * 30)}°
              </span>
            </label>

            <label className="flex items-center gap-2.5 flex-1 min-w-[150px] text-xs text-[#cfccc5]">
              <span className="whitespace-nowrap text-[#a8a49c]">Speed</span>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.01}
                value={state.driveSpeed}
                onChange={(e) =>
                  onChange({
                    driveSpeed: parseFloat(e.target.value),
                    driveMode: 'drive',
                  })
                }
                className="pajero-slider flex-1"
              />
              <span className="font-mono tabular-nums w-14 text-right">
                {Math.round((state.driveMode === 'drive' ? state.driveSpeed : 0) * 90)} km/h
              </span>
            </label>
          </div>
        )}

        {activeTab === 'export' && (
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'glb', label: 'GLB Model (.glb)' },
                  { id: 'gltf', label: 'GLTF Model (.gltf)' },
                  { id: 'textures', label: 'Textures (.zip)' },
                  { id: 'source', label: 'Car Source (.zip)' },
                  { id: 'bundle', label: 'All Files (.zip)' },
                ] as const
              ).map((item) => {
                const isThisBusy = exportBusy === item.id;
                const isPrimary = item.id === 'bundle';
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={exportBusy !== null}
                    onClick={() => onExport(item.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      isPrimary
                        ? 'bg-[#c92a2a] text-white hover:bg-[#b02525]'
                        : 'bg-white/[0.08] text-[#e5e2dc] hover:bg-white/[0.16]'
                    }`}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isThisBusy ? 'Exporting...' : item.label}</span>
                  </button>
                );
              })}
            </div>

            {exportMessage && (
              <span className="text-xs text-[#cfccc5] whitespace-nowrap">{exportMessage}</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
