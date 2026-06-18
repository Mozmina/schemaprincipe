import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Play,
  Square,
  Share2,
  AlertCircle,
  X,
  Droplets,
  Zap,
  CheckCircle2,
  QrCode,
  MousePointer2,
  GitCommit,
  Settings2,
  ThermometerSun,
  Sun,
  Flame,
  Database,
  Server,
  RotateCw,
  GitMerge,
  GitPullRequest,
  ArrowRightCircle,
  SlidersHorizontal,
  Wind,
  Filter,
  Target,
  ShieldAlert,
  Unlink,
  Columns,
  LayoutGrid,
  Thermometer,
  Waypoints,
  Gauge,
  CircleDot,
  Move,
  Activity,
  Printer,
  ZoomIn,
  ZoomOut,
  Maximize2,
} from 'lucide-react';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import type { User } from 'firebase/auth'; // Import correct en tant que type pour TypeScript
import { getFirestore, doc, setDoc, onSnapshot } from 'firebase/firestore';

// --- INITIALISATION FIREBASE (Sécurisée pour Vite/StackBlitz) ---
const firebaseConfig = {
  apiKey: 'AIzaSyAr658LNX_xYSCDISzPqvCw5XAnRStxwBI',
  authDomain: 'schemaprincipe.firebaseapp.com',
  projectId: 'schemaprincipe',
  storageBucket: 'schemaprincipe.firebasestorage.app',
  messagingSenderId: '274904648920',
  appId: '1:274904648920:web:7d16de9f4202172f2d9bad',
  measurementId: 'G-30PXQWJG5P',
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
const auth = getAuth(app);
const db = getFirestore(app);
const appId = 'schemaprincipe';

// --- CONSTANTES PHYSIQUES ---
const CP_WATER = 1.163; // Wh/(L.K), donc P(W) = Q(L/h) × Cp × ΔT
const RHO_WATER = 998; // kg/m³ à température ambiante
const MU_WATER = 0.00089; // Pa.s
const G = 9.81;
const BAR_TO_PA = 100000;
const LPH_TO_M3S = 1 / 3600000;
const REF_FLOW_LPH = 1000;

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

type PipeDiameterOption = { label: string; value: number; nominal: string };

const PIPE_MATERIALS: {
  [key: string]: { label: string; roughnessMm: number };
} = {
  cuivre: { label: 'Cuivre', roughnessMm: 0.0015 },
  multicouche: { label: 'Multicouche / PER', roughnessMm: 0.007 },
  acier: { label: 'Acier noir', roughnessMm: 0.045 },
  acier_galva: { label: 'Acier galvanisé', roughnessMm: 0.15 },
  inox: { label: 'Inox', roughnessMm: 0.015 },
  pvc: { label: 'PVC / évacuation', roughnessMm: 0.0015 },
};

// Les appellations ne veulent pas dire la même chose selon le matériau.
// On stocke le diamètre intérieur réel pour le calcul, mais l’interface affiche la désignation métier.
const MATERIAL_PIPE_DIAMETERS: { [key: string]: PipeDiameterOption[] } = {
  cuivre: [
    { nominal: 'Cuivre 12×1', value: 10, label: 'Cuivre 12×1 - Ø int 10 mm' },
    { nominal: 'Cuivre 14×1', value: 12, label: 'Cuivre 14×1 - Ø int 12 mm' },
    { nominal: 'Cuivre 16×1', value: 14, label: 'Cuivre 16×1 - Ø int 14 mm' },
    { nominal: 'Cuivre 18×1', value: 16, label: 'Cuivre 18×1 - Ø int 16 mm' },
    { nominal: 'Cuivre 22×1', value: 20, label: 'Cuivre 22×1 - Ø int 20 mm' },
    { nominal: 'Cuivre 28×1', value: 26, label: 'Cuivre 28×1 - Ø int 26 mm' },
    { nominal: 'Cuivre 35×1', value: 33, label: 'Cuivre 35×1 - Ø int 33 mm' },
    {
      nominal: 'Cuivre 42×1,5',
      value: 39,
      label: 'Cuivre 42×1,5 - Ø int 39 mm',
    },
    {
      nominal: 'Cuivre 54×1,5',
      value: 51,
      label: 'Cuivre 54×1,5 - Ø int 51 mm',
    },
  ],
  multicouche: [
    {
      nominal: 'Multicouche 16×2',
      value: 12,
      label: 'Multicouche 16×2 - Ø int 12 mm',
    },
    {
      nominal: 'Multicouche 20×2',
      value: 16,
      label: 'Multicouche 20×2 - Ø int 16 mm',
    },
    {
      nominal: 'Multicouche 26×3',
      value: 20,
      label: 'Multicouche 26×3 - Ø int 20 mm',
    },
    {
      nominal: 'Multicouche 32×3',
      value: 26,
      label: 'Multicouche 32×3 - Ø int 26 mm',
    },
    {
      nominal: 'Multicouche 40×3,5',
      value: 33,
      label: 'Multicouche 40×3,5 - Ø int 33 mm',
    },
    {
      nominal: 'Multicouche 50×4',
      value: 42,
      label: 'Multicouche 50×4 - Ø int 42 mm',
    },
    {
      nominal: 'Multicouche 63×4,5',
      value: 54,
      label: 'Multicouche 63×4,5 - Ø int 54 mm',
    },
  ],
  acier: [
    { nominal: 'Acier DN15', value: 16.1, label: 'Acier DN15 - Ø int 16,1 mm' },
    { nominal: 'Acier DN20', value: 21.6, label: 'Acier DN20 - Ø int 21,6 mm' },
    { nominal: 'Acier DN25', value: 27.2, label: 'Acier DN25 - Ø int 27,2 mm' },
    { nominal: 'Acier DN32', value: 35.9, label: 'Acier DN32 - Ø int 35,9 mm' },
    { nominal: 'Acier DN40', value: 41.8, label: 'Acier DN40 - Ø int 41,8 mm' },
    { nominal: 'Acier DN50', value: 53, label: 'Acier DN50 - Ø int 53 mm' },
    { nominal: 'Acier DN65', value: 68.8, label: 'Acier DN65 - Ø int 68,8 mm' },
    { nominal: 'Acier DN80', value: 80.8, label: 'Acier DN80 - Ø int 80,8 mm' },
  ],
  acier_galva: [
    { nominal: 'Galva DN15', value: 16.1, label: 'Galva DN15 - Ø int 16,1 mm' },
    { nominal: 'Galva DN20', value: 21.6, label: 'Galva DN20 - Ø int 21,6 mm' },
    { nominal: 'Galva DN25', value: 27.2, label: 'Galva DN25 - Ø int 27,2 mm' },
    { nominal: 'Galva DN32', value: 35.9, label: 'Galva DN32 - Ø int 35,9 mm' },
    { nominal: 'Galva DN40', value: 41.8, label: 'Galva DN40 - Ø int 41,8 mm' },
    { nominal: 'Galva DN50', value: 53, label: 'Galva DN50 - Ø int 53 mm' },
    { nominal: 'Galva DN65', value: 68.8, label: 'Galva DN65 - Ø int 68,8 mm' },
    { nominal: 'Galva DN80', value: 80.8, label: 'Galva DN80 - Ø int 80,8 mm' },
  ],
  inox: [
    { nominal: 'Inox 15×1', value: 13, label: 'Inox 15×1 - Ø int 13 mm' },
    { nominal: 'Inox 18×1', value: 16, label: 'Inox 18×1 - Ø int 16 mm' },
    {
      nominal: 'Inox 22×1,2',
      value: 19.6,
      label: 'Inox 22×1,2 - Ø int 19,6 mm',
    },
    {
      nominal: 'Inox 28×1,2',
      value: 25.6,
      label: 'Inox 28×1,2 - Ø int 25,6 mm',
    },
    { nominal: 'Inox 35×1,5', value: 32, label: 'Inox 35×1,5 - Ø int 32 mm' },
    { nominal: 'Inox 42×1,5', value: 39, label: 'Inox 42×1,5 - Ø int 39 mm' },
    { nominal: 'Inox 54×1,5', value: 51, label: 'Inox 54×1,5 - Ø int 51 mm' },
  ],
  pvc: [
    { nominal: 'PVC 32×3', value: 26, label: 'PVC 32×3 - Ø int 26 mm' },
    { nominal: 'PVC 40×3', value: 34, label: 'PVC 40×3 - Ø int 34 mm' },
    { nominal: 'PVC 50×3', value: 44, label: 'PVC 50×3 - Ø int 44 mm' },
    { nominal: 'PVC 63×3', value: 57, label: 'PVC 63×3 - Ø int 57 mm' },
    { nominal: 'PVC 75×3', value: 69, label: 'PVC 75×3 - Ø int 69 mm' },
    { nominal: 'PVC 90×3', value: 84, label: 'PVC 90×3 - Ø int 84 mm' },
    {
      nominal: 'PVC 110×3,2',
      value: 103.6,
      label: 'PVC 110×3,2 - Ø int 103,6 mm',
    },
  ],
};

const getMaterialDiameters = (materialKey: string) =>
  MATERIAL_PIPE_DIAMETERS[materialKey] || MATERIAL_PIPE_DIAMETERS.multicouche;

const getDefaultDiameterForMaterial = (materialKey: string) => {
  const diameters = getMaterialDiameters(materialKey);
  return diameters[Math.min(2, diameters.length - 1)]?.value ?? 20;
};

const getClosestDiameterForMaterial = (
  diameterMm: number | undefined,
  materialKey: string
) => {
  const diameters = getMaterialDiameters(materialKey);
  if (diameterMm === undefined || Number.isNaN(diameterMm))
    return getDefaultDiameterForMaterial(materialKey);
  return diameters.reduce((best, current) =>
    Math.abs(current.value - diameterMm) < Math.abs(best.value - diameterMm)
      ? current
      : best
  ).value;
};

const getPipeDiameterLabel = (materialKey: string, diameterMm: number) => {
  const found = getMaterialDiameters(materialKey).find(
    (d) => Math.abs(d.value - diameterMm) < 0.05
  );
  return found?.nominal ?? `Ø int ${diameterMm} mm`;
};

const CIRCUIT_ROLES: {
  [key: string]: {
    label: string;
    short: string;
    thermal: boolean;
    hydraulic: boolean;
    color: string;
    description: string;
  };
} = {
  chauffage: {
    label: 'Chauffage - boucle fermée',
    short: 'Chauffage',
    thermal: true,
    hydraulic: true,
    color: '#dc2626',
    description:
      'Tuyau réellement traversé par le débit de chauffage. Il entre dans les calculs de pertes de charge et de puissance.',
  },
  retour: {
    label: 'Retour chauffage - boucle fermée',
    short: 'Retour',
    thermal: true,
    hydraulic: true,
    color: '#2563eb',
    description:
      'Retour de chauffage. Il reste dans la boucle fermée et participe aux calculs.',
  },
  appoint: {
    label: 'Remplissage / appoint',
    short: 'Appoint',
    thermal: false,
    hydraulic: false,
    color: '#64748b',
    description:
      'Liaison d’appoint pour remplir ou mettre en pression. Elle ne chauffe pas en continu et ne demande pas de puissance à la chaudière.',
  },
  eau_froide: {
    label: 'Eau froide sanitaire',
    short: 'EF',
    thermal: false,
    hydraulic: true,
    color: '#2563eb',
    description:
      'Réseau sanitaire d’eau froide. À utiliser pour les alimentations sanitaires, pas pour la boucle de chauffage.',
  },
  ecs: {
    label: 'Eau chaude sanitaire',
    short: 'ECS',
    thermal: true,
    hydraulic: true,
    color: '#ef4444',
    description: 'Réseau sanitaire d’eau chaude.',
  },
  vidange: {
    label: 'Vidange / purge',
    short: 'Vidange',
    thermal: false,
    hydraulic: false,
    color: '#475569',
    description:
      'Ligne de vidange, purge ou évacuation. Non prise en compte dans la boucle hydraulique principale.',
  },
};

const VALVE_PRESETS: {
  [key: string]: {
    label: string;
    pressureDropRef: number;
    kv: number;
    description: string;
  };
} = {
  boisseau: {
    label: 'Vanne à boisseau sphérique',
    pressureDropRef: 0.03,
    kv: 12,
    description: 'Faible perte de charge, surtout utilisée en isolement.',
  },
  papillon: {
    label: 'Vanne papillon',
    pressureDropRef: 0.05,
    kv: 10,
    description: 'Isolement sur diamètres plus importants.',
  },
  equi: {
    label: 'Vanne d’équilibrage',
    pressureDropRef: 0.25,
    kv: 3.5,
    description:
      'Permet de créer une perte réglable pour équilibrer les branches.',
  },
  thermostatique: {
    label: 'Robinet thermostatique',
    pressureDropRef: 0.18,
    kv: 1.2,
    description:
      'Organe terminal modulant le débit selon la température ambiante.',
  },
  clapet: {
    label: 'Clapet anti-retour',
    pressureDropRef: 0.2,
    kv: 4,
    description: 'Empêche la circulation inverse.',
  },
  disconnecteur: {
    label: 'Disconnecteur BA/CA',
    pressureDropRef: 0.5,
    kv: 2.5,
    description:
      'Organe de protection sanitaire contre les retours d’eau. À fermer après remplissage ou à laisser sur la ligne d’appoint selon la situation pédagogique.',
  },
};

const CLOSABLE_COMPONENT_TYPES = [
  'valve',
  'dir_valve',
  'valve_3w',
  'balance_valve',
  'check_valve',
  'fill_valve',
  'disconnect',
];
const isClosableComponent = (type: string) =>
  CLOSABLE_COMPONENT_TYPES.includes(type);
const MEASURE_COMPONENT_TYPES = [
  'probe_temp',
  'probe_pressure',
  'probe_flow',
  'probe_elec',
  'combustion_analyzer',
];

const GENERATOR_PRESETS: {
  [key: string]: {
    label: string;
    targetTemp: number;
    powerKw: number;
    efficiency?: number;
    cop?: number;
    electricPowerKw?: number;
  };
} = {
  chaudiere_gaz_condensation: {
    label: 'Chaudière gaz condensation',
    targetTemp: 60,
    powerKw: 24,
    efficiency: 0.98,
  },
  chaudiere_fioul: {
    label: 'Chaudière fioul',
    targetTemp: 70,
    powerKw: 28,
    efficiency: 0.9,
  },
  chaudiere_bois: {
    label: 'Chaudière bois / granulés',
    targetTemp: 75,
    powerKw: 25,
    efficiency: 0.88,
  },
  pac_air_eau: {
    label: 'PAC air/eau',
    targetTemp: 45,
    powerKw: 12,
    cop: 3.5,
    electricPowerKw: 3.4,
  },
  solaire: {
    label: 'Solaire thermique',
    targetTemp: 70,
    powerKw: 5,
    efficiency: 0.55,
  },
};

const DEFAULT_SYSTEM_SETTINGS = {
  outdoorTemp: 7,
  indoorTemp: 20,
  indoorSetpoint: 20,
  coldWaterTemp: 15,
  fillPressureBar: 3,
  heatingStaticPressureBar: 1.5,
  defaultEmitterRoomTemp: 20,
  defaultHeatLossWK: 120,
  defaultThermalCapacityKWhK: 3,
  simulationSpeed: 60,
  heatingCurveSlope: 1.4,
  heatingCurveOffset: 20,
  indoorInfluence: 2,
  minFlowTemp: 30,
  maxFlowTemp: 75,
  sizingDeltaT: 20,
  sizingMaxVelocity: 1.0,
  sizingMaxPressureLossPaM: 150,
};

const getHeatingCurveTargetTemp = (
  node: any,
  comp: any,
  systemSettings: any = DEFAULT_SYSTEM_SETTINGS
): number => {
  const settings = node?.settings || {};
  const manualTarget = Number(settings.targetTemp ?? comp?.targetTemp ?? 60);
  if (!settings.heatingCurveEnabled) return manualTarget;

  // Loi d'eau simplifiée et réglable pour usage pédagogique BP MIGCS.
  // Les températures générales viennent du panneau Installation, sauf surcharge locale du générateur.
  const outdoorTemp = Number(
    settings.outdoorTemp ??
      systemSettings.outdoorTemp ??
      DEFAULT_SYSTEM_SETTINGS.outdoorTemp
  );
  const indoorTemp = Number(
    settings.indoorTemp ??
      systemSettings.indoorTemp ??
      DEFAULT_SYSTEM_SETTINGS.indoorTemp
  );
  const indoorSetpoint = Number(
    settings.indoorSetpoint ??
      systemSettings.indoorSetpoint ??
      DEFAULT_SYSTEM_SETTINGS.indoorSetpoint
  );
  const slope = Number(
    settings.heatingCurveSlope ??
      systemSettings.heatingCurveSlope ??
      DEFAULT_SYSTEM_SETTINGS.heatingCurveSlope
  );
  const offset = Number(
    settings.heatingCurveOffset ??
      systemSettings.heatingCurveOffset ??
      DEFAULT_SYSTEM_SETTINGS.heatingCurveOffset
  );
  const indoorInfluence = Number(
    settings.indoorInfluence ??
      systemSettings.indoorInfluence ??
      DEFAULT_SYSTEM_SETTINGS.indoorInfluence
  );
  const minFlowTemp = Number(
    settings.minFlowTemp ??
      systemSettings.minFlowTemp ??
      DEFAULT_SYSTEM_SETTINGS.minFlowTemp
  );
  const maxFlowTemp = Number(
    settings.maxFlowTemp ??
      systemSettings.maxFlowTemp ??
      DEFAULT_SYSTEM_SETTINGS.maxFlowTemp
  );

  const outdoorCorrection = slope * (indoorSetpoint - outdoorTemp);
  const indoorCorrection = indoorInfluence * (indoorSetpoint - indoorTemp);
  const calculated =
    indoorSetpoint + offset + outdoorCorrection + indoorCorrection;
  return clamp(calculated, minFlowTemp, maxFlowTemp);
};

const getEffectiveTargetTemp = (
  node: any,
  comp: any,
  systemSettings: any = DEFAULT_SYSTEM_SETTINGS
): number => {
  if (node?.type === 'wood')
    return getHeatingCurveTargetTemp(node, comp, systemSettings);
  return Number(node?.settings?.targetTemp ?? comp?.targetTemp ?? 60);
};

const NumericInput = ({
  value,
  onCommit,
  step = 0.5,
  min,
  max,
  className = '',
}: {
  value: number;
  onCommit: (value: number) => void;
  step?: number;
  min?: number;
  max?: number;
  className?: string;
}) => {
  const [draft, setDraft] = useState<string>(
    Number.isFinite(Number(value)) ? String(value) : ''
  );

  useEffect(() => {
    setDraft(Number.isFinite(Number(value)) ? String(value) : '');
  }, [value]);

  const commit = () => {
    const normalized = String(draft).replace(',', '.').trim();
    if (
      normalized === '' ||
      normalized === '-' ||
      normalized === '.' ||
      normalized === '-.'
    ) {
      setDraft(Number.isFinite(Number(value)) ? String(value) : '');
      return;
    }
    const parsed = Number(normalized);
    if (!Number.isFinite(parsed)) {
      setDraft(Number.isFinite(Number(value)) ? String(value) : '');
      return;
    }
    const clamped = Math.min(max ?? parsed, Math.max(min ?? parsed, parsed));
    onCommit(clamped);
    setDraft(String(clamped));
  };

  const nudge = (direction: 1 | -1) => {
    const current = Number(String(draft).replace(',', '.'));
    const base = Number.isFinite(current) ? current : Number(value) || 0;
    const next = Math.min(
      max ?? base + direction * step,
      Math.max(min ?? base + direction * step, base + direction * step)
    );
    onCommit(next);
    setDraft(String(next));
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit();
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          nudge(1);
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          nudge(-1);
        }
      }}
      className={className}
    />
  );
};

const getPipeSettings = (edge: any) => {
  const settings = edge.settings || {};
  const materialKey = settings.material || 'multicouche';
  const diameterMm = Number(
    settings.diameterMm ?? getDefaultDiameterForMaterial(materialKey)
  );
  return {
    diameterMm,
    diameterLabel: getPipeDiameterLabel(materialKey, diameterMm),
    lengthM: Number(settings.lengthM ?? 5),
    material: materialKey,
    roughnessMm: Number(
      settings.roughnessMm ?? PIPE_MATERIALS[materialKey]?.roughnessMm ?? 0.007
    ),
    minorK: Number(settings.minorK ?? 0),
    role: String(settings.role ?? 'chauffage'),
  };
};

const getFrictionFactor = (
  re: number,
  roughnessM: number,
  diameterM: number
) => {
  if (!Number.isFinite(re) || re <= 0) return 0;
  if (re < 2300) return 64 / re;
  const relativeRoughness = roughnessM / diameterM;
  const term = relativeRoughness / 3.7 + 5.74 / Math.pow(re, 0.9);
  return 0.25 / Math.pow(Math.log10(term), 2);
};

const getPipeHydraulics = (edge: any, flowRateLph: number) => {
  const s = getPipeSettings(edge);
  const qM3s = Math.max(0, flowRateLph) * LPH_TO_M3S;
  const diameterM = s.diameterMm / 1000;
  const lengthM = Math.max(0, s.lengthM);
  const area = (Math.PI * Math.pow(diameterM, 2)) / 4;
  const velocity = area > 0 ? qM3s / area : 0;
  const reynolds = (velocity * diameterM * RHO_WATER) / MU_WATER;
  const frictionFactor = getFrictionFactor(
    reynolds,
    s.roughnessMm / 1000,
    diameterM
  );
  const dynamicPressurePa = (RHO_WATER * velocity * velocity) / 2;
  const linearDpPa = frictionFactor * (lengthM / diameterM) * dynamicPressurePa;
  const singularDpPa = Math.max(0, s.minorK) * dynamicPressurePa;
  const totalDpPa = linearDpPa + singularDpPa;
  return {
    ...s,
    qM3s,
    velocity,
    reynolds,
    regime:
      reynolds < 2300
        ? 'laminaire'
        : reynolds < 4000
        ? 'transition'
        : 'turbulent',
    frictionFactor,
    linearDpBar: linearDpPa / BAR_TO_PA,
    singularDpBar: singularDpPa / BAR_TO_PA,
    totalDpBar: totalDpPa / BAR_TO_PA,
    totalDpMCE: totalDpPa / (RHO_WATER * G),
  };
};

const getPipeVisualLength = (edge: any, allNodes: any[] = []): number => {
  const n1 = allNodes.find((n: any) => n.id === edge.from);
  const n2 = allNodes.find((n: any) => n.id === edge.to);
  if (!n1 || !n2) return 0;
  const role = String(
    edge.settings?.role ?? getDefaultEdgeRoleByTypes(n1.type, n2.type)
  );
  const routeMode = (edge.settings?.routeMode ?? 'auto') as RouteMode;
  return getSmartOrthogonalSegments(
    n1.x,
    n1.y,
    n2.x,
    n2.y,
    routeMode,
    allNodes,
    [n1.id, n2.id],
    role
  ).reduce((sum, seg) => sum + segmentLength(seg), 0);
};

const getSplitPipeSettings = (
  edgeToSplit: any,
  insertNode: any,
  allNodes: any[]
) => {
  const fromNode = allNodes.find((n: any) => n.id === edgeToSplit.from);
  const toNode = allNodes.find((n: any) => n.id === edgeToSplit.to);
  const originalLengthM = Math.max(
    0.1,
    Number(
      edgeToSplit.settings?.lengthM ?? getPipeSettings(edgeToSplit).lengthM ?? 5
    )
  );
  let ratio = 0.5;
  if (fromNode && toNode) {
    const d1 = Math.hypot(insertNode.x - fromNode.x, insertNode.y - fromNode.y);
    const d2 = Math.hypot(toNode.x - insertNode.x, toNode.y - insertNode.y);
    if (d1 + d2 > 0.1) ratio = clamp(d1 / (d1 + d2), 0.05, 0.95);
  }
  const pipeGroupId = edgeToSplit.settings?.pipeGroupId ?? edgeToSplit.id;
  const base = { ...(edgeToSplit.settings || {}), pipeGroupId, waypoints: [] };
  const firstLength = Math.max(0.1, originalLengthM * ratio);
  const secondLength = Math.max(0.1, originalLengthM - firstLength);
  return {
    first: { ...base, lengthM: Number(firstLength.toFixed(2)) },
    second: { ...base, lengthM: Number(secondLength.toFixed(2)) },
  };
};

const getComponentPressureDrop = (
  node: any,
  comp: any,
  flowRateLph: number
) => {
  if (!comp || node.state === 'closed') return 0;
  const settings = node.settings || {};
  const refDrop = Number(
    settings.pressureDrop ?? comp.pressureDropRef ?? comp.pressureDrop ?? 0
  );
  const refFlow = Number(
    settings.refFlowLph ?? comp.refFlowLph ?? REF_FLOW_LPH
  );
  if (refFlow <= 0) return refDrop;
  return refDrop * Math.pow(Math.max(0, flowRateLph) / refFlow, 2);
};

const getPumpAvailablePressureBar = (node: any, flowRateLph: number) => {
  const comp = COMPONENT_TYPES.PUMP;
  const settings = node.settings || {};
  const headMaxMCE = Number(settings.headMaxMCE ?? comp.headMaxMCE ?? 6);
  const flowMaxLph = Number(settings.flowMaxLph ?? comp.flowMaxLph ?? 2500);
  const shutoffBar = (RHO_WATER * G * headMaxMCE) / BAR_TO_PA;
  if (flowMaxLph <= 0) return 0;
  const ratio = clamp(flowRateLph / flowMaxLph, 0, 1.4);
  // Courbe simplifiée de circulateur : Δp = Δp0 × (1 - (Q/Qmax)²)
  return Math.max(0, shutoffBar * (1 - ratio * ratio));
};

const getThermalPowerKw = (node: any, comp: any) => {
  const settings = node.settings || {};
  if (node.type === 'pac') {
    const cop = Number(settings.cop ?? comp.cop ?? 3.5);
    const electricPowerKw = Number(
      settings.electricPowerKw ?? comp.electricPowerKw ?? 3.5
    );
    return Math.max(0, electricPowerKw * cop);
  }
  if (node.type === 'solar') {
    const areaM2 = Number(settings.areaM2 ?? comp.areaM2 ?? 4);
    const irradianceWm2 = Number(
      settings.irradianceWm2 ?? comp.irradianceWm2 ?? 700
    );
    const efficiency = Number(settings.efficiency ?? comp.efficiency ?? 0.55);
    return Math.max(0, (areaM2 * irradianceWm2 * efficiency) / 1000);
  }
  const nominalPower = Number(settings.powerKw ?? comp.powerKw ?? 0);
  const efficiency = Number(settings.efficiency ?? comp.efficiency ?? 1);
  return Math.max(0, nominalPower * efficiency);
};

const interpolateColor = (a: number[], b: number[], t: number) => {
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r}, ${g}, ${bl})`;
};

type RouteMode =
  | 'auto'
  | 'horizontalFirst'
  | 'verticalFirst'
  | 'threeSegmentH'
  | 'threeSegmentV';

type RouteSegment = [number, number, number, number];

const isAlmostAligned = (a: number, b: number, tolerance = 2) =>
  Math.abs(a - b) <= tolerance;

const getOrthogonalSegments = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  routeMode: RouteMode = 'auto'
): RouteSegment[] => {
  if (isAlmostAligned(y1, y2)) return [[x1, y1, x2, y2]];
  if (isAlmostAligned(x1, x2)) return [[x1, y1, x2, y2]];

  const dx = Math.abs(x2 - x1);
  const dy = Math.abs(y2 - y1);
  const resolvedMode: RouteMode =
    routeMode === 'auto'
      ? dx >= dy
        ? 'horizontalFirst'
        : 'verticalFirst'
      : routeMode;

  if (resolvedMode === 'threeSegmentH') {
    const midX = (x1 + x2) / 2;
    return [
      [x1, y1, midX, y1],
      [midX, y1, midX, y2],
      [midX, y2, x2, y2],
    ];
  }

  if (resolvedMode === 'threeSegmentV') {
    const midY = (y1 + y2) / 2;
    return [
      [x1, y1, x1, midY],
      [x1, midY, x2, midY],
      [x2, midY, x2, y2],
    ];
  }

  if (resolvedMode === 'verticalFirst') {
    return [
      [x1, y1, x1, y2],
      [x1, y2, x2, y2],
    ];
  }

  return [
    [x1, y1, x2, y1],
    [x2, y1, x2, y2],
  ];
};

const segmentsToPath = (segments: RouteSegment[]): string => {
  if (segments.length === 0) return '';
  const [x1, y1] = segments[0];
  return (
    `M ${x1} ${y1} ` + segments.map(([, , x2, y2]) => `L ${x2} ${y2}`).join(' ')
  );
};

const getOrthogonalPath = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  routeMode: RouteMode = 'auto'
): string => segmentsToPath(getOrthogonalSegments(x1, y1, x2, y2, routeMode));

const getLabelPointOnOrthogonalPath = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  routeMode: RouteMode = 'auto'
) => {
  const segments = getOrthogonalSegments(x1, y1, x2, y2, routeMode);
  const longest = segments
    .map((s) => ({ s, length: Math.hypot(s[2] - s[0], s[3] - s[1]) }))
    .sort((a, b) => b.length - a.length)[0]?.s ?? [x1, y1, x2, y2];
  const [sx1, sy1, sx2, sy2] = longest;
  const isHorizontal = Math.abs(sy2 - sy1) <= Math.abs(sx2 - sx1);
  return {
    x: (sx1 + sx2) / 2,
    y: (sy1 + sy2) / 2 + (isHorizontal ? -18 : 0),
  };
};

const getDistanceToEdge = (
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  routeMode: RouteMode = 'auto'
): number => {
  const distToSegment = (
    px: number,
    py: number,
    sx1: number,
    sy1: number,
    sx2: number,
    sy2: number
  ): number => {
    if (sy1 === sy2) {
      if (px >= Math.min(sx1, sx2) && px <= Math.max(sx1, sx2))
        return Math.abs(py - sy1);
      return Math.min(
        Math.hypot(px - sx1, py - sy1),
        Math.hypot(px - sx2, py - sy2)
      );
    }
    if (py >= Math.min(sy1, sy2) && py <= Math.max(sy1, sy2))
      return Math.abs(px - sx1);
    return Math.min(
      Math.hypot(px - sx1, py - sy1),
      Math.hypot(px - sx2, py - sy2)
    );
  };

  return Math.min(
    ...getOrthogonalSegments(x1, y1, x2, y2, routeMode).map(
      ([sx1, sy1, sx2, sy2]) => distToSegment(px, py, sx1, sy1, sx2, sy2)
    )
  );
};

const getClosestPointOnSegment = (
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0)
    return { x: x1, y: y1, distance: Math.hypot(px - x1, py - y1) };
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lengthSq, 0, 1);
  const x = x1 + t * dx;
  const y = y1 + t * dy;
  return { x, y, distance: Math.hypot(px - x, py - y) };
};

const getClosestPointOnOrthogonalPath = (
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  routeMode: RouteMode = 'auto'
) => {
  return getOrthogonalSegments(x1, y1, x2, y2, routeMode)
    .map(([sx1, sy1, sx2, sy2]) =>
      getClosestPointOnSegment(px, py, sx1, sy1, sx2, sy2)
    )
    .sort((a, b) => a.distance - b.distance)[0];
};

const pointListToSegments = (
  points: Array<{ x: number; y: number }>
): RouteSegment[] => {
  const segments: RouteSegment[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (!isAlmostAligned(a.x, b.x) && !isAlmostAligned(a.y, b.y)) continue;
    if (isAlmostAligned(a.x, b.x) && isAlmostAligned(a.y, b.y)) continue;
    segments.push([a.x, a.y, b.x, b.y]);
  }
  return segments;
};

const simplifySegments = (segments: RouteSegment[]): RouteSegment[] => {
  const cleaned = segments.filter(
    ([x1, y1, x2, y2]) => !isAlmostAligned(x1, x2) || !isAlmostAligned(y1, y2)
  );
  const result: RouteSegment[] = [];
  cleaned.forEach((seg) => {
    const last = result[result.length - 1];
    if (!last) {
      result.push(seg);
      return;
    }
    const [lx1, ly1, lx2, ly2] = last;
    const [sx1, sy1, sx2, sy2] = seg;
    const sameHorizontal =
      isAlmostAligned(ly1, ly2) &&
      isAlmostAligned(sy1, sy2) &&
      isAlmostAligned(ly2, sy1);
    const sameVertical =
      isAlmostAligned(lx1, lx2) &&
      isAlmostAligned(sx1, sx2) &&
      isAlmostAligned(lx2, sx1);
    if (sameHorizontal || sameVertical) {
      result[result.length - 1] = [lx1, ly1, sx2, sy2];
    } else {
      result.push(seg);
    }
  });
  return result;
};

const segmentLength = ([x1, y1, x2, y2]: RouteSegment) =>
  Math.hypot(x2 - x1, y2 - y1);

const segmentIntersectsRect = (
  seg: RouteSegment,
  rect: { left: number; top: number; right: number; bottom: number }
) => {
  const [x1, y1, x2, y2] = seg;
  if (isAlmostAligned(y1, y2)) {
    const y = y1;
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    return (
      y >= rect.top &&
      y <= rect.bottom &&
      maxX >= rect.left &&
      minX <= rect.right
    );
  }
  const x = x1;
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);
  return (
    x >= rect.left && x <= rect.right && maxY >= rect.top && minY <= rect.bottom
  );
};

const distanceSegmentToRect = (
  seg: RouteSegment,
  rect: { left: number; top: number; right: number; bottom: number }
) => {
  if (segmentIntersectsRect(seg, rect)) return 0;
  const [x1, y1, x2, y2] = seg;
  if (isAlmostAligned(y1, y2)) {
    const y = y1;
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const dx =
      maxX < rect.left
        ? rect.left - maxX
        : minX > rect.right
        ? minX - rect.right
        : 0;
    const dy =
      y < rect.top ? rect.top - y : y > rect.bottom ? y - rect.bottom : 0;
    return Math.hypot(dx, dy);
  }
  const x = x1;
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);
  const dx =
    x < rect.left ? rect.left - x : x > rect.right ? x - rect.right : 0;
  const dy =
    maxY < rect.top
      ? rect.top - maxY
      : minY > rect.bottom
      ? minY - rect.bottom
      : 0;
  return Math.hypot(dx, dy);
};

const getSmartOrthogonalSegments = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  routeMode: RouteMode = 'auto',
  allNodes: any[] = [],
  ignoreNodeIds: string[] = [],
  roleKey = 'chauffage'
): RouteSegment[] => {
  if (routeMode !== 'auto')
    return getOrthogonalSegments(x1, y1, x2, y2, routeMode);
  if (isAlmostAligned(y1, y2) || isAlmostAligned(x1, x2))
    return getOrthogonalSegments(x1, y1, x2, y2, routeMode);

  const obstacleRects = allNodes
    .filter(
      (node: any) =>
        node && !ignoreNodeIds.includes(node.id) && node.type !== 'joint'
    )
    .map((node: any) => ({
      left: node.x - 52,
      right: node.x + 52,
      top: node.y - 52,
      bottom: node.y + 52,
    }));

  const offsets = [-220, -160, -100, -60, 60, 100, 160, 220];
  const candidates: RouteSegment[][] = [
    getOrthogonalSegments(x1, y1, x2, y2, 'horizontalFirst'),
    getOrthogonalSegments(x1, y1, x2, y2, 'verticalFirst'),
    getOrthogonalSegments(x1, y1, x2, y2, 'threeSegmentH'),
    getOrthogonalSegments(x1, y1, x2, y2, 'threeSegmentV'),
  ];

  offsets.forEach((offset) => {
    candidates.push(
      pointListToSegments([
        { x: x1, y: y1 },
        { x: x1, y: y1 + offset },
        { x: x2, y: y1 + offset },
        { x: x2, y: y2 },
      ])
    );
    candidates.push(
      pointListToSegments([
        { x: x1, y: y1 },
        { x: x1 + offset, y: y1 },
        { x: x1 + offset, y: y2 },
        { x: x2, y: y2 },
      ])
    );
  });

  const scored = candidates
    .map((candidate) => simplifySegments(candidate))
    .filter((candidate) => candidate.length > 0)
    .map((candidate) => {
      const length = candidate.reduce(
        (sum, seg) => sum + segmentLength(seg),
        0
      );
      const turns = Math.max(0, candidate.length - 1);
      let obstaclePenalty = 0;
      candidate.forEach((seg) => {
        obstacleRects.forEach((rect) => {
          const distance = distanceSegmentToRect(seg, rect);
          if (distance <= 0) obstaclePenalty += 100000;
          else if (distance < 30) obstaclePenalty += (30 - distance) * 200;
        });
      });
      // Petit biais métier : les retours sont plus lisibles quand ils passent plus bas que les départs.
      const averageY =
        candidate.reduce((sum, seg) => sum + (seg[1] + seg[3]) / 2, 0) /
        candidate.length;
      const returnBias =
        roleKey === 'retour_chauffage' || roleKey === 'retour'
          ? -averageY * 0.02
          : 0;
      const score = length + turns * 55 + obstaclePenalty + returnBias;
      return { candidate, score };
    })
    .sort((a, b) => a.score - b.score);

  return (
    scored[0]?.candidate ??
    getOrthogonalSegments(x1, y1, x2, y2, 'horizontalFirst')
  );
};

const getLabelPointFromSegments = (segments: RouteSegment[]) => {
  const longest = segments
    .map((s) => ({ s, length: segmentLength(s) }))
    .sort((a, b) => b.length - a.length)[0]?.s ?? [0, 0, 0, 0];
  const [sx1, sy1, sx2, sy2] = longest;
  const isHorizontal = Math.abs(sy2 - sy1) <= Math.abs(sx2 - sx1);
  return {
    x: (sx1 + sx2) / 2,
    y: (sy1 + sy2) / 2 + (isHorizontal ? -18 : 0),
  };
};

const getClosestPointOnSegments = (
  px: number,
  py: number,
  segments: RouteSegment[]
) => {
  return segments
    .map(([sx1, sy1, sx2, sy2]) =>
      getClosestPointOnSegment(px, py, sx1, sy1, sx2, sy2)
    )
    .sort((a, b) => a.distance - b.distance)[0];
};

// --- COMPOSANTS DU DOMAINE ---
const COMPONENT_CATEGORIES = {
  GENERATORS: 'Générateurs & Sources',
  STORAGE: 'Stockage',
  HYDRAULICS: 'Hydraulique',
  TREATMENT: 'Sécurité & Traitement',
  EMITTERS: 'Émetteurs',
  MEASURES: 'Mesures & Diagnostic',
};

const COMPONENT_TYPES: { [key: string]: any } = {
  SOURCE: {
    id: 'source',
    name: 'Eau de ville',
    icon: Droplets,
    color: 'text-blue-500',
    category: 'GENERATORS',
    targetTemp: 15,
    pressureOut: 3.0,
    description: 'Alimentation froide avec pression disponible.',
  },
  PAC: {
    id: 'pac',
    name: 'Pompe à Chaleur',
    icon: ThermometerSun,
    color: 'text-orange-500',
    category: 'GENERATORS',
    targetTemp: 55,
    electricPowerKw: 3.5,
    cop: 3.5,
    powerKw: 12,
    pressureDrop: 0.08,
    description: 'Puissance thermique calculée à partir de P électrique × COP.',
  },
  SOLAR: {
    id: 'solar',
    name: 'Solaire Thermique',
    icon: Sun,
    color: 'text-yellow-500',
    category: 'GENERATORS',
    targetTemp: 70,
    powerKw: 5,
    areaM2: 4,
    irradianceWm2: 700,
    efficiency: 0.55,
    pressureDrop: 0.08,
    description:
      'Capteur solaire thermique : la puissance peut être calculée avec surface × ensoleillement × rendement.',
  },
  WOOD: {
    id: 'wood',
    name: 'Chaudière',
    icon: Flame,
    color: 'text-red-600',
    category: 'GENERATORS',
    targetTemp: 75,
    powerKw: 25,
    efficiency: 0.92,
    flueTemp: 120,
    co2Percent: 9,
    coPpm: 30,
    pressureDrop: 0.08,
    description:
      'Générateur de chaleur : puissance nominale, rendement, température de départ et valeurs de combustion peuvent être réglés.',
  },
  TANK: {
    id: 'tank',
    name: 'Ballon de stockage',
    icon: Database,
    color: 'text-blue-700',
    category: 'STORAGE',
    pressureDrop: 0.1,
    volumeL: 200,
    storedTemp: 50,
    mixingFactor: 0.35,
    standbyLossW: 80,
    description:
      'Volume tampon ou ballon : permet de travailler volume, température stockée, pertes et mélange.',
  },
  MIX_BOTTLE: {
    id: 'mix_bottle',
    name: 'Bouteille de mélange',
    icon: Server,
    color: 'text-indigo-500',
    category: 'STORAGE',
    pressureDrop: 0.05,
    volumeL: 20,
    primaryFlowLph: 1000,
    secondaryFlowLph: 1000,
    description:
      'Séparateur hydraulique : support pédagogique pour distinguer primaire et secondaire.',
  },
  PUMP: {
    id: 'pump',
    name: 'Circulateur',
    icon: RotateCw,
    color: 'text-emerald-600',
    interactive: true,
    category: 'HYDRAULICS',
    flowRate: 1000,
    flowMaxLph: 2500,
    headMaxMCE: 6,
    pressureBoost: 1.5,
  },
  VALVE: {
    id: 'valve',
    name: "Vanne d'isolement",
    icon: Settings2,
    color: 'text-gray-600',
    interactive: true,
    category: 'HYDRAULICS',
    pressureDrop: 0.05,
  },
  DIR_VALVE: {
    id: 'dir_valve',
    name: 'Vanne directionnelle',
    icon: GitMerge,
    color: 'text-purple-600',
    interactive: true,
    category: 'HYDRAULICS',
    pressureDrop: 0.1,
  },
  VALVE_3W: {
    id: 'valve_3w',
    name: 'Vanne 3 voies',
    icon: Waypoints,
    color: 'text-fuchsia-600',
    interactive: true,
    category: 'HYDRAULICS',
    pressureDrop: 0.1,
    autoMode: false,
    targetTemp: 35,
  },
  MIX_VALVE: {
    id: 'mix_valve',
    name: 'Mitigeur thermostatique',
    icon: GitPullRequest,
    color: 'text-pink-600',
    interactive: true,
    category: 'HYDRAULICS',
    pressureDrop: 0.1,
    targetTemp: 38,
    mixRatio: 50,
    maxTemp: 50,
    description:
      'Mélange deux arrivées pour obtenir une température de sortie. Le ratio peut être manuel ou piloté par consigne.',
  },
  CHECK_VALVE: {
    id: 'check_valve',
    name: 'Clapet anti-retour',
    icon: ArrowRightCircle,
    color: 'text-gray-500',
    interactive: true,
    category: 'HYDRAULICS',
    pressureDrop: 0.2,
    valveType: 'clapet',
    description:
      'Laisse passer le fluide dans le sens du tuyau et empêche le retour. Le mode fermé simule un clapet bloqué.',
  },
  BALANCE_VALVE: {
    id: 'balance_valve',
    name: 'Vanne équilibrage',
    icon: SlidersHorizontal,
    color: 'text-gray-700',
    interactive: true,
    category: 'HYDRAULICS',
    pressureDrop: 0.3,
    kv: 3.5,
    openingPercent: 100,
    valveType: 'equi',
    description:
      'Organe d’équilibrage : on règle son ouverture, son Kv ou une perte de charge de référence.',
  },
  JOINT: {
    id: 'joint',
    name: 'Point de passage',
    icon: CircleDot,
    color: 'text-slate-400',
    category: 'HYDRAULICS',
    invisible: true,
    pressureDrop: 0,
  },
  AIR_SEP: {
    id: 'air_sep',
    name: 'Dégazeur',
    icon: Wind,
    color: 'text-sky-400',
    category: 'TREATMENT',
    pressureDrop: 0.05,
    purgeEfficiency: 80,
    airContentPercent: 0,
    description:
      'Séparateur d’air : organe de purge et de protection du réseau hydraulique.',
  },
  FILTER: {
    id: 'filter',
    name: 'Pot de décantation',
    icon: Filter,
    color: 'text-amber-700',
    category: 'TREATMENT',
    pressureDrop: 0.1,
    foulingPercent: 0,
    magnetic: true,
    description:
      'Filtration et décantation : plus l’encrassement augmente, plus la perte de charge augmente.',
  },
  EXP_VESSEL: {
    id: 'exp_vessel',
    name: "Vase d'expansion",
    icon: Target,
    color: 'text-red-500',
    category: 'TREATMENT',
    prechargeBar: 1.5,
    volumeL: 18,
    systemVolumeL: 120,
    description:
      'Vase d’expansion : réglage de la pression de gonflage, volume du vase et volume d’installation.',
  },
  SAFETY: {
    id: 'safety',
    name: 'Groupe de sécurité',
    icon: ShieldAlert,
    color: 'text-red-600',
    category: 'TREATMENT',
    setPressure: 7,
    description:
      'Groupe de sécurité sanitaire : soupape, clapet et évacuation. Pression de déclenchement réglable.',
  },
  DISCONNECT: {
    id: 'disconnect',
    name: 'Disconnecteur',
    icon: Unlink,
    color: 'text-slate-800',
    interactive: true,
    category: 'TREATMENT',
    pressureDrop: 0.5,
    pressureDropRef: 0.5,
    valveType: 'disconnecteur',
    description:
      'Protège le réseau d’eau potable contre les retours d’eau du circuit fermé. Il peut être ouvert pour le remplissage puis fermé en exploitation.',
  },
  RADIATOR: {
    id: 'radiator',
    name: 'Radiateur',
    icon: Columns,
    color: 'text-slate-600',
    category: 'EMITTERS',
    powerW: 1500,
    emitterModel: 'fixed',
    designDeltaT: 50,
    exponent: 1.3,
    roomTemp: 20,
    pressureDrop: 0.2,
  },
  FLOOR: {
    id: 'floor',
    name: 'Plancher Chauffant',
    icon: LayoutGrid,
    color: 'text-orange-400',
    category: 'EMITTERS',
    powerW: 3000,
    emitterModel: 'fixed',
    designDeltaT: 30,
    exponent: 1.1,
    roomTemp: 20,
    pressureDrop: 0.4,
  },
  MANIFOLD: {
    id: 'manifold',
    name: 'Collecteur / nourrice',
    icon: GitMerge,
    color: 'text-cyan-700',
    category: 'HYDRAULICS',
    pressureDrop: 0.05,
    pressureDropRef: 0.05,
    outletsCount: 4,
    branchFlowLph: 250,
    description:
      'Collecteur de distribution : nombre de départs et débit par branche réglables pour les activités d’équilibrage.',
  },
  FILL_VALVE: {
    id: 'fill_valve',
    name: 'Robinet de remplissage',
    icon: Droplets,
    color: 'text-sky-600',
    interactive: true,
    category: 'TREATMENT',
    pressureDrop: 0.05,
    description:
      'Permet l’appoint d’eau du circuit fermé. À placer sur une liaison de type remplissage / appoint.',
  },
  SAFETY_VALVE: {
    id: 'safety_valve',
    name: 'Soupape de sécurité',
    icon: ShieldAlert,
    color: 'text-red-700',
    category: 'TREATMENT',
    setPressure: 3,
    dischargeFlowLph: 0,
    description:
      'Organe de sécurité limitant la pression maximale du réseau. Elle est indiquée ouverte si la pression dépasse la consigne.',
  },
  EXPANSION_VESSEL: {
    id: 'expansion_vessel',
    name: 'Vase expansion réglable',
    icon: Target,
    color: 'text-red-500',
    category: 'TREATMENT',
    prechargeBar: 1.5,
    volumeL: 18,
    description:
      'Compense la dilatation de l’eau. Les valeurs sont visibles pour travailler la mise en pression.',
  },
  PROBE_TEMP: {
    id: 'probe_temp',
    name: 'Thermomètre mobile',
    icon: Thermometer,
    color: 'text-red-500',
    category: 'MEASURES',
    measure: 'temp',
    pressureDrop: 0,
    description:
      'Outil de mesure mobile : lecture par position au-dessus d’un tuyau ou branchement par câble sur tuyau/équipement.',
  },
  PROBE_PRESSURE: {
    id: 'probe_pressure',
    name: 'Manomètre mobile',
    icon: Gauge,
    color: 'text-blue-600',
    category: 'MEASURES',
    measure: 'pressure',
    pressureDrop: 0,
    description:
      'Manomètre mobile : lecture par position ou prise de pression raccordée par câble.',
  },
  PROBE_FLOW: {
    id: 'probe_flow',
    name: 'Débitmètre mobile',
    icon: Activity,
    color: 'text-emerald-600',
    category: 'MEASURES',
    measure: 'flow',
    pressureDrop: 0,
    description:
      'Débitmètre mobile : lecture par position ou raccordement par câble sur un tronçon.',
  },
  PROBE_ELEC: {
    id: 'probe_elec',
    name: 'Contrôle électrique',
    icon: Zap,
    color: 'text-yellow-600',
    category: 'MEASURES',
    measure: 'electric',
    pressureDrop: 0,
    description:
      'Permet d’afficher tension, intensité et puissance électrique quand il est raccordé par câble à un générateur ou circulateur.',
  },
  COMBUSTION_ANALYZER: {
    id: 'combustion_analyzer',
    name: 'Analyse combustion',
    icon: Flame,
    color: 'text-red-600',
    category: 'MEASURES',
    measure: 'combustion',
    pressureDrop: 0,
    description:
      'Outil pédagogique : il doit être raccordé par câble à une chaudière pour relever rendement, CO₂, CO et température de fumées.',
  },
};

const getDefaultEdgeRoleByTypes = (fromType?: string, toType?: string) => {
  const from = fromType || '';
  const to = toType || '';
  const fromComp = COMPONENT_TYPES[String(from).toUpperCase()];
  const toComp = COMPONENT_TYPES[String(to).toUpperCase()];
  if (
    from === 'source' &&
    ['wood', 'pac', 'solar', 'tank', 'mix_bottle', 'pump'].includes(to)
  )
    return 'appoint';
  if (from === 'source') return 'eau_froide';
  if (
    [
      'probe_temp',
      'probe_pressure',
      'probe_flow',
      'probe_elec',
      'combustion_analyzer',
    ].includes(from) ||
    [
      'probe_temp',
      'probe_pressure',
      'probe_flow',
      'probe_elec',
      'combustion_analyzer',
    ].includes(to)
  )
    return 'chauffage';
  // Lecture métier : un tuyau qui arrive sur un émetteur est un départ, un tuyau qui part d'un émetteur est un retour.
  // Cela facilite la création d'un vrai schéma complet départ / retour sans devoir régler le rôle à chaque fois.
  if (toComp?.category === 'EMITTERS') return 'chauffage';
  if (fromComp?.category === 'EMITTERS') return 'retour';
  return 'chauffage';
};

const isMeasureComponentType = (type?: string) => {
  if (!type) return false;
  return Boolean(COMPONENT_TYPES[type.toUpperCase()]?.measure);
};

const getEmitterPowerW = (node: any) => {
  const comp = COMPONENT_TYPES[node?.type?.toUpperCase?.()];
  if (!comp || comp.category !== 'EMITTERS') return 0;
  return Math.max(0, Number(node?.settings?.powerW ?? comp.powerW ?? 0));
};

const estimateDownstreamEmitterDemandW = (
  edge: any,
  nodes: any[],
  edges: any[]
) => {
  if (!edge) return 0;

  // Dimensionnement type abaque : on cherche la puissance des émetteurs que CE tuyau doit desservir.
  // On ne se base pas sur le débit simulé, car le débit simulé dépend lui-même du diamètre, du circulateur
  // et de l'équilibrage. Utiliser ce débit pour choisir un diamètre crée une boucle de calcul trompeuse.
  const thermalEdges = edges.filter((e: any) => {
    const role = String(e.settings?.role ?? 'chauffage');
    return (
      e.id !== edge.id &&
      (CIRCUIT_ROLES[role]?.thermal || CIRCUIT_ROLES[role]?.hydraulic)
    );
  });

  const exploreSide = (startId: string) => {
    const visited = new Set<string>();
    const stack = [startId];
    let emitterPowerW = 0;
    let hasGeneratorOrPump = false;

    while (stack.length > 0) {
      const nodeId = stack.pop();
      if (!nodeId || visited.has(nodeId)) continue;
      visited.add(nodeId);

      const node = nodes.find((n: any) => n.id === nodeId);
      if (!node) continue;

      const comp = COMPONENT_TYPES[node.type?.toUpperCase?.()];
      if (comp?.category === 'EMITTERS')
        emitterPowerW += getEmitterPowerW(node);
      if (comp?.category === 'GENERATORS' || node.type === 'pump')
        hasGeneratorOrPump = true;

      thermalEdges.forEach((e: any) => {
        if (e.from === nodeId && !visited.has(e.to)) stack.push(e.to);
        if (e.to === nodeId && !visited.has(e.from)) stack.push(e.from);
      });
    }

    return { emitterPowerW, hasGeneratorOrPump, visited };
  };

  const sideFrom = exploreSide(edge.from);
  const sideTo = exploreSide(edge.to);

  // Cas normal : un côté est côté générateur/circulateur, l'autre côté est côté émetteurs.
  if (sideFrom.hasGeneratorOrPump && !sideTo.hasGeneratorOrPump)
    return sideTo.emitterPowerW;
  if (sideTo.hasGeneratorOrPump && !sideFrom.hasGeneratorOrPump)
    return sideFrom.emitterPowerW;

  // Cas d'une branche vers un seul émetteur : les deux côtés peuvent contenir des émetteurs si le réseau est bouclé.
  // On prend alors le plus petit côté non nul, ce qui évite de dimensionner une petite branche comme un collecteur complet.
  const candidates = [sideFrom.emitterPowerW, sideTo.emitterPowerW].filter(
    (v) => v > 0
  );
  if (candidates.length > 0) return Math.min(...candidates);

  return 0;
};

const getRequiredHeatingFlowLph = (powerW: number, deltaT: number) => {
  const dt = Math.max(1, Number(deltaT) || 20);
  return Math.max(0, Number(powerW) || 0) / (CP_WATER * dt);
};

const suggestDiameterFromDemand = (
  powerW: number,
  materialKey: string,
  deltaT = 20,
  maxVelocity = 1.0,
  maxPressureLossPaM = 150,
  currentFlowLph = 0
) => {
  // Dimensionnement pédagogique type abaque.
  // Le diamètre conseillé doit venir de la DEMANDE des émetteurs : Q = P / (1,163 x DeltaT).
  // Le débit réel simulé est affiché pour le diagnostic d'équilibrage, mais il ne sert pas à choisir le calibre,
  // sinon l'outil confond dimensionnement et défaut de réglage hydraulique.
  const designFlowLph = getRequiredHeatingFlowLph(powerW, deltaT);
  const realFlowLph = Math.max(0, Number(currentFlowLph) || 0);
  const flowLph = designFlowLph;
  const balanceRatio = designFlowLph > 1 ? realFlowLph / designFlowLph : 0;
  const balanceStatus =
    designFlowLph <= 1
      ? 'no_demand'
      : balanceRatio > 1.5
      ? 'over_flow'
      : balanceRatio < 0.6
      ? 'under_flow'
      : 'ok';

  const options = getMaterialDiameters(materialKey);
  let fallback = options[options.length - 1];
  let chosen = fallback;
  let chosenInfo: any = null;
  let hasAcceptableOption = false;

  for (const option of options) {
    const fakeEdge = {
      settings: {
        material: materialKey,
        diameterMm: option.value,
        lengthM: 1,
        roughnessMm: PIPE_MATERIALS[materialKey]?.roughnessMm ?? 0.007,
        minorK: 0,
        role: 'chauffage',
      },
    };
    const info = getPipeHydraulics(fakeEdge, flowLph);
    const paPerM = info.linearDpBar * BAR_TO_PA;
    const acceptableVelocity = info.velocity <= maxVelocity;
    const acceptableLoss = paPerM <= maxPressureLossPaM;
    chosenInfo = { ...info, paPerM, acceptableVelocity, acceptableLoss };
    if (acceptableVelocity && acceptableLoss) {
      chosen = option;
      hasAcceptableOption = true;
      break;
    }
  }

  if (!hasAcceptableOption) {
    chosen = fallback;
    const fakeEdge = {
      settings: {
        material: materialKey,
        diameterMm: chosen.value,
        lengthM: 1,
        roughnessMm: PIPE_MATERIALS[materialKey]?.roughnessMm ?? 0.007,
        minorK: 0,
        role: 'chauffage',
      },
    };
    const info = getPipeHydraulics(fakeEdge, flowLph);
    const paPerM = info.linearDpBar * BAR_TO_PA;
    chosenInfo = {
      ...info,
      paPerM,
      acceptableVelocity: info.velocity <= maxVelocity,
      acceptableLoss: paPerM <= maxPressureLossPaM,
    };
  }

  return {
    option: chosen,
    flowLph,
    designFlowLph,
    realFlowLph,
    basis: 'demande_emetteurs',
    balanceRatio,
    balanceStatus,
    info: chosenInfo,
    hasAcceptableOption,
  };
};

const getEdgeSizingRole = (edge: any, nodes: any[]) => {
  const fromNode = nodes.find((n: any) => n.id === edge.from);
  const toNode = nodes.find((n: any) => n.id === edge.to);
  return String(
    edge.settings?.role ??
      getDefaultEdgeRoleByTypes(fromNode?.type, toNode?.type)
  );
};

const computeNetworkSizingDemandsW = (nodes: any[], edges: any[]) => {
  const demands: { [key: string]: number } = {};
  edges.forEach((e: any) => {
    demands[e.id] = 0;
  });

  const usableEdges = edges.filter((e: any) => {
    const fromNode = nodes.find((n: any) => n.id === e.from);
    const toNode = nodes.find((n: any) => n.id === e.to);
    if (
      isMeasureComponentType(fromNode?.type) ||
      isMeasureComponentType(toNode?.type)
    )
      return false;
    const role = getEdgeSizingRole(e, nodes);
    return role === 'chauffage' || role === 'retour';
  });

  const sourceIds = nodes
    .filter((n: any) => {
      const comp = COMPONENT_TYPES[n.type?.toUpperCase?.()];
      return (
        comp?.category === 'GENERATORS' ||
        n.type === 'pump' ||
        n.type === 'valve_3w'
      );
    })
    .map((n: any) => n.id);

  const emitters = nodes.filter((n: any) => {
    const comp = COMPONENT_TYPES[n.type?.toUpperCase?.()];
    return comp?.category === 'EMITTERS' && getEmitterPowerW(n) > 0;
  });

  const findPath = (
    startIds: string[],
    targetIds: string[],
    role: 'chauffage' | 'retour'
  ) => {
    const targetSet = new Set(targetIds);
    const queue = [...startIds];
    const seen = new Set<string>(startIds);
    const prev: { [nodeId: string]: { previous: string; edgeId: string } } = {};

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (targetSet.has(current)) {
        const path: string[] = [];
        let cursor = current;
        while (prev[cursor]) {
          path.push(prev[cursor].edgeId);
          cursor = prev[cursor].previous;
        }
        return path.reverse();
      }

      usableEdges.forEach((edge: any) => {
        if (getEdgeSizingRole(edge, nodes) !== role) return;
        if (edge.from !== current && edge.to !== current) return;
        const next = edge.from === current ? edge.to : edge.from;
        if (seen.has(next)) return;
        seen.add(next);
        prev[next] = { previous: current, edgeId: edge.id };
        queue.push(next);
      });
    }
    return null;
  };

  emitters.forEach((emitter: any) => {
    const powerW = getEmitterPowerW(emitter);
    const supplyPath = findPath(sourceIds, [emitter.id], 'chauffage');
    if (supplyPath)
      supplyPath.forEach((edgeId) => {
        demands[edgeId] = (demands[edgeId] || 0) + powerW;
      });

    const returnPath = findPath([emitter.id], sourceIds, 'retour');
    if (returnPath)
      returnPath.forEach((edgeId) => {
        demands[edgeId] = (demands[edgeId] || 0) + powerW;
      });
  });

  edges.forEach((edge: any) => {
    const role = getEdgeSizingRole(edge, nodes);
    if (
      (role === 'chauffage' || role === 'retour') &&
      (!demands[edge.id] || demands[edge.id] <= 0)
    ) {
      demands[edge.id] = estimateDownstreamEmitterDemandW(edge, nodes, edges);
    }
  });

  return demands;
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [schemaId, setSchemaId] = useState<string | null>(null);

  const [nodes, setNodes] = useState<any[]>([]);
  const [edges, setEdges] = useState<any[]>([]);

  const [mode, setMode] = useState<string>('select');
  const [selectedNodeType, setSelectedNodeType] = useState<string>('source');
  const [selectedPipeSettings, setSelectedPipeSettings] = useState<any>({
    role: 'chauffage',
    routeMode: 'auto',
    material: 'multicouche',
    diameterMm: getDefaultDiameterForMaterial('multicouche'),
    roughnessMm: PIPE_MATERIALS.multicouche.roughnessMm,
    lengthM: 5,
    minorK: 0,
  });
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<string | null>(null);
  const [connectingFrom, setConnectingFrom] = useState<string | null>(null);
  const [measurementCableFrom, setMeasurementCableFrom] = useState<
    string | null
  >(null);
  const [isSimulating, setIsSimulating] = useState<boolean>(true);

  const [draggingNode, setDraggingNode] = useState<string | null>(null);
  const [pressedEdge, setPressedEdge] = useState<any | null>(null);
  const [draggingWaypoint, setDraggingWaypoint] = useState<{
    edgeId: string;
    waypointId: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const [offset, setOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const svgRef = useRef<SVGSVGElement | null>(null);

  const edgesRef = useRef<any[]>([]);
  const edgeTempsRef = useRef<{ [key: string]: number }>({});

  const [shareModalOpen, setShareModalOpen] = useState<boolean>(false);
  const [shareUrl, setShareUrl] = useState<string>('');
  const [autoBalanceSummary, setAutoBalanceSummary] = useState<string>('');
  const [activePaletteCategory, setActivePaletteCategory] =
    useState<string>('ALL');
  const [showHydraulicPanel, setShowHydraulicPanel] = useState<boolean>(true);
  const [showSystemConfigPanel, setShowSystemConfigPanel] =
    useState<boolean>(false);
  const [systemSettings, setSystemSettings] = useState<any>({
    ...DEFAULT_SYSTEM_SETTINGS,
  });
  const [roomStates, setRoomStates] = useState<{
    [key: string]: { temp: number };
  }>({});
  const [viewBox, setViewBox] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  }>({ x: 0, y: 0, width: 1400, height: 800 });
  const [isPanningCanvas, setIsPanningCanvas] = useState<boolean>(false);
  const panStartRef = useRef<{
    clientX: number;
    clientY: number;
    viewBox: { x: number; y: number; width: number; height: number };
  } | null>(null);

  // --- GARANTIE CHARGEMENT TAILWIND ---
  // Injecte dynamiquement le CDN Tailwind au cas où le compilateur PostCSS local échoue
  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://cdn.tailwindcss.com';
    document.head.appendChild(script);
    return () => {
      document.head.removeChild(script);
    };
  }, []);

  useEffect(() => {
    const syncViewBoxSize = () => {
      const svg = svgRef.current;
      if (!svg) return;
      const width = Math.max(800, svg.clientWidth || 1400);
      const height = Math.max(500, svg.clientHeight || 800);
      setViewBox((prev) => ({ ...prev, width, height }));
    };
    syncViewBoxSize();
    window.addEventListener('resize', syncViewBoxSize);
    return () => window.removeEventListener('resize', syncViewBoxSize);
  }, []);

  const zoomCanvasAt = (
    clientX: number | null,
    clientY: number | null,
    factor: number
  ) => {
    const svg = svgRef.current;
    setViewBox((prev) => {
      const rect = svg?.getBoundingClientRect();
      const sx =
        rect && clientX !== null
          ? clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1)
          : 0.5;
      const sy =
        rect && clientY !== null
          ? clamp((clientY - rect.top) / Math.max(1, rect.height), 0, 1)
          : 0.5;
      const worldX = prev.x + sx * prev.width;
      const worldY = prev.y + sy * prev.height;
      const newWidth = clamp(prev.width * factor, 250, 8000);
      const newHeight = clamp(prev.height * factor, 180, 6000);
      return {
        x: worldX - sx * newWidth,
        y: worldY - sy * newHeight,
        width: newWidth,
        height: newHeight,
      };
    });
  };

  const fitViewToSchema = () => {
    const svg = svgRef.current;
    const clientWidth = Math.max(800, svg?.clientWidth || 1400);
    const clientHeight = Math.max(500, svg?.clientHeight || 800);

    const points: Array<{ x: number; y: number }> = [];
    nodes.forEach((n: any) => points.push({ x: n.x, y: n.y }));
    edges.forEach((edge: any) => {
      (edge.waypoints || []).forEach((wp: any) =>
        points.push({ x: wp.x, y: wp.y })
      );
      const a = nodes.find((n: any) => n.id === edge.from);
      const b = nodes.find((n: any) => n.id === edge.to);
      if (a) points.push({ x: a.x, y: a.y });
      if (b) points.push({ x: b.x, y: b.y });
    });

    if (points.length === 0) {
      setViewBox({ x: 0, y: 0, width: clientWidth, height: clientHeight });
      return;
    }

    const padding = 180;
    const minX = Math.min(...points.map((p) => p.x)) - padding;
    const maxX = Math.max(...points.map((p) => p.x)) + padding;
    const minY = Math.min(...points.map((p) => p.y)) - padding;
    const maxY = Math.max(...points.map((p) => p.y)) + padding;
    let width = Math.max(400, maxX - minX);
    let height = Math.max(300, maxY - minY);
    const targetRatio = clientWidth / clientHeight;
    const currentRatio = width / height;
    if (currentRatio > targetRatio) {
      const adjustedHeight = width / targetRatio;
      const diff = adjustedHeight - height;
      height = adjustedHeight;
      setViewBox({ x: minX, y: minY - diff / 2, width, height });
    } else {
      const adjustedWidth = height * targetRatio;
      const diff = adjustedWidth - width;
      width = adjustedWidth;
      setViewBox({ x: minX - diff / 2, y: minY, width, height });
    }
  };

  const handleCanvasWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.12 : 0.88;
    zoomCanvasAt(e.clientX, e.clientY, factor);
  };

  const printSchema = () => {
    setSelectedNode(null);
    setSelectedEdge(null);
    setShowSystemConfigPanel(false);
    setShowHydraulicPanel(false);
    setTimeout(() => window.print(), 120);
  };

  // --- AUTHENTIFICATION ---
  useEffect(() => {
    const initAuth = async () => {
      try {
        await signInAnonymously(auth);
      } catch (err) {
        console.error("Erreur d'authentification :", err);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, setUser);
    return () => unsubscribe();
  }, []);

  // --- CHARGEMENT DU SCHEMA ---
  useEffect(() => {
    if (!user) return;
    const urlParams = new URLSearchParams(window.location.search);
    const idFromUrl = urlParams.get('schema');
    if (idFromUrl) {
      setSchemaId(idFromUrl);
      const schemaRef = doc(
        db,
        'artifacts',
        appId,
        'public',
        'data',
        'schemas',
        idFromUrl
      );
      const unsubscribe = onSnapshot(
        schemaRef,
        (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            setNodes(data.nodes || []);
            setEdges(data.edges || []);
            setSystemSettings({
              ...DEFAULT_SYSTEM_SETTINGS,
              ...(data.systemSettings || {}),
            });
            setRoomStates({});
          }
        },
        (err) => console.error('Erreur de chargement', err)
      );
      return () => unsubscribe();
    }
  }, [user]);

  // --- MOTEUR THERMODYNAMIQUE & FLUIDIQUE AVANCE ---
  const {
    nodeTemps,
    nodePressures,
    edgeTemps,
    edgePressures,
    pipeResults,
    waterNodes,
    totalPressureDrop,
    totalPipePressureDrop,
    totalComponentPressureDrop,
    pumpAvailablePressure,
    effectiveFlowRate,
    nodeThermalPowers,
    nodeRoomTemps,
    nodeRoomLosses,
    nodeFlowRates,
  } = useMemo(() => {
    if (!isSimulating)
      return {
        nodeTemps: {},
        nodePressures: {},
        edgeTemps: {},
        edgePressures: {},
        pipeResults: {},
        waterNodes: new Set<string>(),
        totalPressureDrop: 0,
        totalPipePressureDrop: 0,
        totalComponentPressureDrop: 0,
        pumpAvailablePressure: 0,
        effectiveFlowRate: 0,
        nodeThermalPowers: {},
        nodeRoomTemps: {},
        nodeRoomLosses: {},
        nodeFlowRates: {},
      };

    let nTemps: { [key: string]: number } = {};
    let nPressures: { [key: string]: number } = {};
    let eTemps: { [key: string]: number } = {};
    let ePressures: { [key: string]: number } = {};
    let waterNodesSet = new Set<string>();
    let nodePowers: { [key: string]: number } = {};
    let nodeRooms: { [key: string]: number } = {};
    let nodeLosses: { [key: string]: number } = {};
    let nodeFlowRates: { [key: string]: number } = {};

    const pumpNodes = nodes.filter(
      (n: any) => n.type === 'pump' && n.state !== 'closed'
    );
    const roleOfEdge = (edge: any) => {
      const fromNode = nodes.find((n: any) => n.id === edge.from);
      const toNode = nodes.find((n: any) => n.id === edge.to);
      return String(
        edge.settings?.role ??
          getDefaultEdgeRoleByTypes(fromNode?.type, toNode?.type)
      );
    };
    const edgeTouchesMeasure = (edge: any) => {
      const fromNode = nodes.find((n: any) => n.id === edge.from);
      const toNode = nodes.find((n: any) => n.id === edge.to);
      return (
        isMeasureComponentType(fromNode?.type) ||
        isMeasureComponentType(toNode?.type)
      );
    };
    const isThermalEdge = (edge: any) =>
      !edgeTouchesMeasure(edge) &&
      Boolean(CIRCUIT_ROLES[roleOfEdge(edge)]?.thermal);
    const isHydraulicCalcEdge = (edge: any) =>
      !edgeTouchesMeasure(edge) &&
      Boolean(CIRCUIT_ROLES[roleOfEdge(edge)]?.hydraulic);
    const staticHeatingPressureBar = Math.max(
      0,
      Number(
        systemSettings.heatingStaticPressureBar ??
          DEFAULT_SYSTEM_SETTINGS.heatingStaticPressureBar
      )
    );
    const isOutgoingEdgeBlocked = (edge: any) => {
      const fromNode = nodes.find((n: any) => n.id === edge.from);
      if (!fromNode) return false;
      const settings = fromNode.settings || {};
      if (isClosableComponent(fromNode.type) && fromNode.state === 'closed')
        return true;
      if (fromNode.type === 'dir_valve') {
        const mode = settings.directionMode ?? 'all';
        if (mode === 'all') return false;
        const outgoing = edges.filter((e: any) => e.from === fromNode.id);
        const outletIndex = outgoing.findIndex((e: any) => e.id === edge.id);
        return outletIndex !== Number(mode);
      }
      if (
        fromNode.type === 'valve_3w' &&
        (settings.valve3wFunction ?? 'mixing') === 'diverting'
      ) {
        const outgoing = edges.filter((e: any) => e.from === fromNode.id);
        const outletIndex = outgoing.findIndex((e: any) => e.id === edge.id);
        const ratio = Number(settings.mixRatio ?? 50);
        if (outletIndex === 0) return ratio <= 1;
        if (outletIndex === 1) return ratio >= 99;
      }
      return false;
    };

    const isActiveHydraulicEdge = (edge: any) =>
      isHydraulicCalcEdge(edge) && !isOutgoingEdgeBlocked(edge);
    const isActiveHeatingEdge = (edge: any) => {
      const role = roleOfEdge(edge);
      return (
        isActiveHydraulicEdge(edge) &&
        (role === 'chauffage' || role === 'retour')
      );
    };

    const nodeTouchesHydraulic = (nodeId: string) =>
      edges.some(
        (e: any) =>
          (e.from === nodeId || e.to === nodeId) && isActiveHydraulicEdge(e)
      );
    const nodeTouchesClosedHeatingLoop = (nodeId: string) =>
      edges.some((e: any) => {
        if (e.from !== nodeId && e.to !== nodeId) return false;
        return isActiveHeatingEdge(e);
      });

    const hasClosedLoopThroughPump = () => {
      const activeHeatingEdges = edges.filter((e: any) =>
        isActiveHeatingEdge(e)
      );
      if (activeHeatingEdges.length < 2 || pumpNodes.length === 0) return false;

      const adjacency: { [key: string]: Set<string> } = {};
      const add = (a: string, b: string) => {
        if (!adjacency[a]) adjacency[a] = new Set<string>();
        if (!adjacency[b]) adjacency[b] = new Set<string>();
        adjacency[a].add(b);
        adjacency[b].add(a);
      };
      activeHeatingEdges.forEach((e: any) => add(e.from, e.to));

      const pathExistsWithout = (
        start: string,
        target: string,
        forbidden: string
      ) => {
        const seen = new Set<string>([forbidden]);
        const queue = [start];
        while (queue.length > 0) {
          const current = queue.shift()!;
          if (current === target) return true;
          if (seen.has(current)) continue;
          seen.add(current);
          Array.from(adjacency[current] ?? []).forEach((next) => {
            if (!seen.has(next)) queue.push(next);
          });
        }
        return false;
      };

      return pumpNodes.some((pump: any) => {
        const neighbors = Array.from(adjacency[pump.id] ?? []);
        if (neighbors.length < 2) return false;
        for (let i = 0; i < neighbors.length; i++) {
          for (let j = i + 1; j < neighbors.length; j++) {
            if (pathExistsWithout(neighbors[i], neighbors[j], pump.id))
              return true;
          }
        }
        return false;
      });
    };

    const closedHeatingLoopAvailable = hasClosedLoopThroughPump();

    // --- Répartition pédagogique des débits ---
    // Le débit total de pompe ne doit pas traverser chaque radiateur en entier.
    // Dans un réseau avec départ + retour, chaque branche d'émetteur reçoit une part du débit
    // proportionnelle à sa puissance. Cela permet d'obtenir de vraies températures de retour.
    const totalEmitterDemandW = Math.max(
      0,
      nodes.reduce((sum: number, n: any) => sum + getEmitterPowerW(n), 0)
    );

    const getNodeBranchDemandW = (node: any) => {
      const comp = COMPONENT_TYPES[node?.type?.toUpperCase?.()];
      if (comp?.category === 'EMITTERS') return getEmitterPowerW(node);
      const outgoingDemand = edges
        .filter((e: any) => e.from === node?.id && isActiveHeatingEdge(e))
        .reduce(
          (sum: number, e: any) =>
            sum + estimateDownstreamEmitterDemandW(e, nodes, edges),
          0
        );
      return outgoingDemand;
    };

    const getEdgeBranchDemandW = (edge: any) => {
      const fromNode = nodes.find((n: any) => n.id === edge.from);
      const toNode = nodes.find((n: any) => n.id === edge.to);
      const fromComp = COMPONENT_TYPES[fromNode?.type?.toUpperCase?.()];
      const toComp = COMPONENT_TYPES[toNode?.type?.toUpperCase?.()];
      if (fromComp?.category === 'EMITTERS') return getEmitterPowerW(fromNode);
      if (toComp?.category === 'EMITTERS') return getEmitterPowerW(toNode);
      const downstreamDemand = estimateDownstreamEmitterDemandW(
        edge,
        nodes,
        edges
      );
      return downstreamDemand;
    };

    const getEstimatedEdgeFlowLph = (edge: any, totalFlowLph: number) => {
      if (totalFlowLph <= 0) return 0;
      const role = roleOfEdge(edge);
      if (role !== 'chauffage' && role !== 'retour') return totalFlowLph;
      const branchDemand = getEdgeBranchDemandW(edge);
      if (totalEmitterDemandW > 0 && branchDemand > 0) {
        return clamp(
          (totalFlowLph * branchDemand) / totalEmitterDemandW,
          0,
          totalFlowLph
        );
      }
      // Une canalisation principale de retour ou de départ sans émetteur directement en aval
      // conserve le débit total pour éviter d'afficher 0 L/h sur le collecteur principal.
      return totalFlowLph;
    };

    const getEstimatedNodeFlowLph = (node: any, totalFlowLph: number) => {
      if (totalFlowLph <= 0) return 0;
      const comp = COMPONENT_TYPES[node?.type?.toUpperCase?.()];
      if (comp?.category === 'EMITTERS') {
        const demand = getEmitterPowerW(node);
        return totalEmitterDemandW > 0
          ? clamp(
              (totalFlowLph * demand) / totalEmitterDemandW,
              0,
              totalFlowLph
            )
          : totalFlowLph;
      }
      const demand = getNodeBranchDemandW(node);
      if (
        totalEmitterDemandW > 0 &&
        demand > 0 &&
        comp?.category !== 'GENERATORS' &&
        node?.type !== 'pump'
      ) {
        return clamp(
          (totalFlowLph * demand) / totalEmitterDemandW,
          0,
          totalFlowLph
        );
      }
      return totalFlowLph;
    };

    const computeLossAtFlow = (flowRateLph: number) => {
      const pipeDetails: { [key: string]: any } = {};
      let pipeLoss = 0;
      edges.forEach((e: any) => {
        const activeForCalc =
          isActiveHydraulicEdge(e) &&
          (roleOfEdge(e) !== 'chauffage' && roleOfEdge(e) !== 'retour'
            ? true
            : closedHeatingLoopAvailable);
        const edgeFlowLph = activeForCalc
          ? getEstimatedEdgeFlowLph(e, flowRateLph)
          : 0;
        const result = getPipeHydraulics(e, edgeFlowLph);
        pipeDetails[e.id] = {
          ...result,
          role: roleOfEdge(e),
          activeForCalc,
          flowLph: edgeFlowLph,
          branchDemandW: getEdgeBranchDemandW(e),
        };
        if (activeForCalc) pipeLoss += result.totalDpBar;
      });

      let componentLoss = 0;
      nodes.forEach((n: any) => {
        const comp = COMPONENT_TYPES[n.type.toUpperCase()];
        if (
          !comp ||
          n.type === 'pump' ||
          n.type === 'source' ||
          comp.category === 'MEASURES'
        )
          return;
        if (!nodeTouchesHydraulic(n.id)) return;
        if (isClosableComponent(n.type) && n.state === 'closed') {
          componentLoss += 999; // organe fermé sur la boucle : le débit calculé tombe quasiment à zéro
          return;
        }
        componentLoss += getComponentPressureDrop(
          n,
          comp,
          getEstimatedNodeFlowLph(n, flowRateLph)
        );
      });

      return {
        pipeLoss,
        componentLoss,
        totalLoss: pipeLoss + componentLoss,
        pipeDetails,
      };
    };

    const pumpPressureAtFlow = (flowRateLph: number) =>
      pumpNodes.reduce(
        (sum: number, pump: any) =>
          sum + getPumpAvailablePressureBar(pump, flowRateLph),
        0
      );

    let calcFlowRate = 0;
    if (pumpNodes.length > 0) {
      if (!closedHeatingLoopAvailable) {
        // Pas de boucle fermée réelle : la pompe ne peut pas créer de débit utile.
        // Cela évite d'afficher un débit dans un réseau ouvert ou sur des branches de radiateurs sans retour.
        calcFlowRate = 0;
      } else {
        const maxPumpFlow = pumpNodes.reduce((sum: number, n: any) => {
          const comp = COMPONENT_TYPES.PUMP;
          return (
            sum + Number(n.settings?.flowMaxLph ?? comp.flowMaxLph ?? 2500)
          );
        }, 0);
        let low = 0;
        let high = Math.max(200, maxPumpFlow);
        for (let i = 0; i < 35; i++) {
          const mid = (low + high) / 2;
          const loss = computeLossAtFlow(mid).totalLoss;
          const available = pumpPressureAtFlow(mid);
          if (available >= loss) low = mid;
          else high = mid;
        }
        calcFlowRate = low;
      }
    } else {
      // Circuit sans circulateur : débit uniquement pour les réseaux ouverts pressurisés, pas pour un simple appoint chaudière.
      const hasActiveHydraulicPipe = edges.some((e: any) =>
        isHydraulicCalcEdge(e)
      );
      const pressurizedSource = nodes.some((n: any) => {
        const comp = COMPONENT_TYPES[n.type.toUpperCase()];
        return comp?.pressureOut !== undefined;
      });
      calcFlowRate = pressurizedSource && hasActiveHydraulicPipe ? 250 : 0;
    }

    const lossAtFlow = computeLossAtFlow(calcFlowRate);
    const pipeDetails = lossAtFlow.pipeDetails;
    const calcPressureDrop = lossAtFlow.totalLoss;
    const calcPipeDrop = lossAtFlow.pipeLoss;
    const calcComponentDrop = lossAtFlow.componentLoss;
    const availablePumpPressure = pumpPressureAtFlow(calcFlowRate);

    nodes.forEach((n: any) => {
      nodeFlowRates[n.id] = getEstimatedNodeFlowLph(n, calcFlowRate);
    });

    // 1. Initialisation des sources thermiques et pressions disponibles.
    nodes.forEach((n: any) => {
      const comp = COMPONENT_TYPES[n.type.toUpperCase()];
      const settings = n.settings || {};

      const hasNoIncoming =
        edges.filter((e: any) => e.to === n.id).length === 0;
      if (
        comp?.targetTemp !== undefined &&
        (n.type === 'source' || comp.category === 'GENERATORS' || hasNoIncoming)
      ) {
        nTemps[n.id] =
          n.type === 'source'
            ? Number(
                settings.targetTemp ??
                  systemSettings.coldWaterTemp ??
                  DEFAULT_SYSTEM_SETTINGS.coldWaterTemp
              )
            : getEffectiveTargetTemp(n, comp, systemSettings);
        waterNodesSet.add(n.id);
      }
      if (comp?.pressureOut !== undefined) {
        nPressures[n.id] = Number(
          settings.pressureOut ??
            (n.type === 'source'
              ? systemSettings.fillPressureBar
              : comp.pressureOut)
        );
        waterNodesSet.add(n.id);
      }
      if (
        nodeTouchesClosedHeatingLoop(n.id) &&
        (nPressures[n.id] === undefined ||
          nPressures[n.id] < staticHeatingPressureBar)
      ) {
        // En chauffage fermé, le réseau a une pression statique de remplissage même sans eau de ville raccordée en permanence.
        // La pompe ajoute une pression différentielle, mais elle ne crée pas seule la pression statique du réseau.
        nPressures[n.id] = staticHeatingPressureBar;
        waterNodesSet.add(n.id);
      }
      if (n.type === 'pump' && !nPressures[n.id]) {
        nPressures[n.id] = Math.max(
          staticHeatingPressureBar,
          availablePumpPressure
        );
      }
    });

    let changed = true;
    let loops = 0;

    while (changed && loops < 80) {
      changed = false;
      loops++;

      edges.forEach((edge: any) => {
        const sourceTemp = nTemps[edge.from];
        const sourcePress = nPressures[edge.from];
        const isBlocked = isOutgoingEdgeBlocked(edge);

        const edgeRole = roleOfEdge(edge);
        const thermalAllowed = Boolean(CIRCUIT_ROLES[edgeRole]?.thermal);
        const hydraulicAllowed = Boolean(CIRCUIT_ROLES[edgeRole]?.hydraulic);

        if (!isBlocked) {
          if (
            thermalAllowed &&
            calcFlowRate > 0 &&
            sourceTemp !== undefined &&
            eTemps[edge.id] !== sourceTemp
          ) {
            eTemps[edge.id] = sourceTemp;
            changed = true;
          }
          if (
            (!thermalAllowed || calcFlowRate <= 0) &&
            eTemps[edge.id] !== undefined
          ) {
            delete eTemps[edge.id];
            changed = true;
          }
          const pipeLoss = hydraulicAllowed
            ? pipeDetails[edge.id]?.totalDpBar ?? 0
            : 0;
          const pipePress =
            sourcePress !== undefined
              ? Math.max(0, sourcePress - pipeLoss)
              : undefined;
          if (pipePress !== undefined && ePressures[edge.id] !== pipePress) {
            ePressures[edge.id] = pipePress;
            changed = true;
          }
        } else {
          if (eTemps[edge.id] !== undefined) {
            delete eTemps[edge.id];
            changed = true;
          }
          if (ePressures[edge.id] !== undefined) {
            delete ePressures[edge.id];
            changed = true;
          }
        }
      });

      nodes.forEach((n: any) => {
        const incomingEdges = edges.filter(
          (e: any) =>
            e.to === n.id &&
            (eTemps[e.id] !== undefined || ePressures[e.id] !== undefined)
        );
        const incomingThermalEdges = incomingEdges.filter(
          (e: any) => eTemps[e.id] !== undefined && isThermalEdge(e)
        );
        const comp = COMPONENT_TYPES[n.type.toUpperCase()];
        const settings = n.settings || {};

        if (incomingEdges.length > 0) {
          waterNodesSet.add(n.id);

          let outTemp: number | undefined;
          if (
            (n.type === 'valve_3w' || n.type === 'mix_valve') &&
            incomingThermalEdges.length >= 2
          ) {
            const t1 = eTemps[incomingThermalEdges[0].id] ?? 15;
            const t2 = eTemps[incomingThermalEdges[1].id] ?? 15;
            let ratioA =
              settings.mixRatio !== undefined ? settings.mixRatio / 100 : 0.5;
            if (settings.autoMode || n.type === 'mix_valve') {
              const target = Number(
                settings.targetTemp ?? comp.targetTemp ?? 38
              );
              if (Math.abs(t1 - t2) > 0.5)
                ratioA = clamp((target - t2) / (t1 - t2), 0, 1);
            }
            outTemp = t1 * ratioA + t2 * (1 - ratioA);
            if (n.type === 'mix_valve')
              outTemp = Math.min(
                Number(settings.maxTemp ?? comp.maxTemp ?? 50),
                outTemp
              );
          } else {
            const validTemps = incomingThermalEdges
              .map((e: any) => eTemps[e.id])
              .filter((t: any) => t !== undefined);
            if (validTemps.length > 0) {
              const avgTemp =
                validTemps.reduce((a: number, b: number) => a + b, 0) /
                validTemps.length;

              if (comp.category === 'GENERATORS') {
                const maxPowerKw = getThermalPowerKw(n, comp);
                const target = getEffectiveTargetTemp(n, comp, systemSettings);
                const possibleDeltaT =
                  calcFlowRate > 0
                    ? (maxPowerKw * 1000) / (calcFlowRate * CP_WATER)
                    : 0;
                outTemp = Math.min(target, avgTemp + possibleDeltaT);
                nodePowers[n.id] = Math.max(
                  0,
                  (calcFlowRate * CP_WATER * (outTemp - avgTemp)) / 1000
                );
              } else if (n.type === 'tank') {
                const storedTemp = Number(
                  settings.storedTemp ?? comp.storedTemp ?? avgTemp
                );
                const mixingFactor = clamp(
                  Number(settings.mixingFactor ?? comp.mixingFactor ?? 0.35),
                  0,
                  1
                );
                outTemp =
                  avgTemp * (1 - mixingFactor) + storedTemp * mixingFactor;
              } else if (comp.category === 'EMITTERS') {
                const nominalPowerW = Number(
                  settings.powerW ?? comp.powerW ?? 0
                );
                const initialRoomTemp = Number(
                  settings.initialRoomTemp ??
                    settings.roomTemp ??
                    systemSettings.defaultEmitterRoomTemp ??
                    systemSettings.indoorTemp ??
                    comp.roomTemp ??
                    20
                );
                const roomTemp = Number(
                  roomStates[n.id]?.temp ?? initialRoomTemp
                );
                const designDeltaT = Math.max(
                  1,
                  Number(settings.designDeltaT ?? comp.designDeltaT ?? 50)
                );
                const exponent = Number(
                  settings.exponent ?? comp.exponent ?? 1.3
                );
                const availableDelta = Math.max(0, avgTemp - roomTemp);
                const emitterModel = String(
                  settings.emitterModel ?? comp.emitterModel ?? 'fixed'
                );

                // Formule techno côté eau : P = Q x 1,163 x DeltaT.
                // Formule techno côté local : pertes = H x (T_piece - T_exterieure).
                // L'émetteur ne peut pas retirer plus de chaleur que ce que le débit d'eau peut transporter.
                const requestedPowerW =
                  emitterModel === 'nominalCurve'
                    ? nominalPowerW *
                      Math.pow(availableDelta / designDeltaT, exponent)
                    : nominalPowerW;
                const nodeFlowRateLph = getEstimatedNodeFlowLph(
                  n,
                  calcFlowRate
                );
                const maxExtractableW =
                  nodeFlowRateLph > 0
                    ? nodeFlowRateLph * CP_WATER * availableDelta
                    : 0;
                const realPowerW = Math.max(
                  0,
                  Math.min(requestedPowerW, maxExtractableW)
                );
                const dropT =
                  nodeFlowRateLph > 0
                    ? realPowerW / (nodeFlowRateLph * CP_WATER)
                    : 0;
                outTemp = Math.max(roomTemp, avgTemp - dropT);
                nodePowers[n.id] = realPowerW / 1000;
                nodeRooms[n.id] = roomTemp;
                const heatLossWK = Number(
                  settings.heatLossWK ??
                    systemSettings.defaultHeatLossWK ??
                    DEFAULT_SYSTEM_SETTINGS.defaultHeatLossWK
                );
                const outdoorTemp = Number(
                  systemSettings.outdoorTemp ??
                    DEFAULT_SYSTEM_SETTINGS.outdoorTemp
                );
                nodeLosses[n.id] =
                  Math.max(0, heatLossWK * (roomTemp - outdoorTemp)) / 1000;
              } else {
                outTemp = avgTemp;
              }
            }
          }

          if (
            outTemp !== undefined &&
            nTemps[n.id] !== outTemp &&
            !Number.isNaN(outTemp)
          ) {
            nTemps[n.id] = outTemp;
            changed = true;
          }

          const validPressures = incomingEdges
            .map((e: any) => ePressures[e.id])
            .filter((p: any) => p !== undefined);
          if (validPressures.length > 0) {
            let inPress = Math.min(...validPressures);
            let outPress = inPress;

            if (n.type === 'pump') {
              outPress = inPress + getPumpAvailablePressureBar(n, calcFlowRate);
            } else if (
              comp &&
              (comp.pressureDrop !== undefined ||
                comp.pressureDropRef !== undefined)
            ) {
              outPress = Math.max(
                0,
                inPress -
                  getComponentPressureDrop(
                    n,
                    comp,
                    getEstimatedNodeFlowLph(n, calcFlowRate)
                  )
              );
            }
            if (['safety', 'safety_valve'].includes(n.type)) {
              const setPressure = Number(
                settings.setPressure ?? comp.setPressure ?? 3
              );
              if (inPress > setPressure) outPress = setPressure;
            }

            if (
              outPress !== undefined &&
              nPressures[n.id] !== outPress &&
              !Number.isNaN(outPress)
            ) {
              nPressures[n.id] = outPress;
              changed = true;
            }
          }
        }
      });
    }

    // --- Correction métier des retours après émetteurs ---
    // Un radiateur est traité comme un organe 2 ports : une arrivée chaude et une sortie retour.
    // Le delta T n'est PAS imposé à 10 °C : il est calculé avec la formule BP : P = Q x 1,163 x DeltaT.
    // La direction de dessin du tuyau ne doit pas bloquer le calcul : si un tuyau touche un émetteur
    // et qu'il est classé "retour", ou qu'il n'est pas le tuyau le plus chaud raccordé à l'émetteur,
    // il reçoit la température de retour calculée.
    const activeReturnEdges = edges.filter(
      (e: any) => roleOfEdge(e) === 'retour' && isActiveHeatingEdge(e)
    );
    const detectedEmitterReturnEdgeIds = new Set<string>();

    // Repères utilisés pour deviner le côté départ d'un émetteur.
    // Dans un schéma pédagogique sans ports physiques, le tuyau départ est généralement celui
    // qui est le plus proche du circulateur / vanne 3 voies / bouteille de mélange.
    // Les autres tuyaux raccordés à l'émetteur sont traités comme des retours calculés.
    const supplyAnchorNodes = nodes.filter(
      (n: any) =>
        (n.type === 'pump' && n.state !== 'closed') ||
        n.type === 'valve_3w' ||
        n.type === 'mix_valve' ||
        n.type === 'mix_bottle'
    );
    const fallbackSupplyAnchors =
      supplyAnchorNodes.length > 0
        ? supplyAnchorNodes
        : nodes.filter((n: any) => {
            const comp = COMPONENT_TYPES[n.type?.toUpperCase?.()];
            return comp?.category === 'GENERATORS';
          });

    const distanceToSupplyAnchors = (nodeId: string) => {
      const node = nodes.find((n: any) => n.id === nodeId);
      if (!node || fallbackSupplyAnchors.length === 0)
        return Number.POSITIVE_INFINITY;
      return Math.min(
        ...fallbackSupplyAnchors.map((anchor: any) =>
          Math.hypot(node.x - anchor.x, node.y - anchor.y)
        )
      );
    };

    const otherNodeIdOfEdge = (edge: any, nodeId: string) =>
      edge.from === nodeId ? edge.to : edge.from;

    const isReturnPropagationNode = (nodeId: string) => {
      const node = nodes.find((n: any) => n.id === nodeId);
      const comp = COMPONENT_TYPES[node?.type?.toUpperCase?.()];
      if (!node || !comp) return false;
      // On propage une température de retour dans les tés, points de passage, collecteurs et organes simples.
      // On ne traverse pas un générateur, un circulateur, une V3V ou un émetteur, sinon la température retour
      // peut contaminer artificiellement le départ.
      if (
        comp.category === 'GENERATORS' ||
        comp.category === 'EMITTERS' ||
        comp.category === 'MEASURES'
      )
        return false;
      if (['pump', 'valve_3w', 'mix_valve', 'dir_valve'].includes(node.type))
        return false;
      return true;
    };
    const sharePropagatingNode = (a: any, b: any) => {
      const shared = [a.from, a.to].filter(
        (nodeId) => nodeId === b.from || nodeId === b.to
      );
      return shared.some((nodeId) => isReturnPropagationNode(nodeId));
    };
    const isEmitterNodeId = (nodeId: string) => {
      const node = nodes.find((n: any) => n.id === nodeId);
      const comp = COMPONENT_TYPES[node?.type?.toUpperCase?.()];
      return Boolean(comp?.category === 'EMITTERS');
    };
    const returnEdgeTemps: { [key: string]: number } = {};

    const getConnectedHeatingEdges = (nodeId: string) =>
      edges.filter(
        (e: any) =>
          (e.from === nodeId || e.to === nodeId) && isActiveHeatingEdge(e)
      );

    nodes.forEach((emitter: any) => {
      const emitterComp = COMPONENT_TYPES[emitter.type?.toUpperCase?.()];
      if (!emitterComp || emitterComp.category !== 'EMITTERS') return;
      const connected = getConnectedHeatingEdges(emitter.id);
      if (connected.length === 0) return;

      const edgeTempsKnown = connected
        .map((edge: any) => ({ edge, temp: eTemps[edge.id] }))
        .filter(
          (item: any) => item.temp !== undefined && !Number.isNaN(item.temp)
        );
      if (edgeTempsKnown.length === 0) return;

      // Détection robuste du côté départ.
      // Avant cette correction, si le retour était dessiné dans le mauvais sens ou restait en rôle chauffage,
      // il pouvait être choisi comme départ, ce qui empêchait la baisse de température sur le retour.
      // Priorité :
      // 1. tuyau explicitement marqué départ chauffage,
      // 2. tuyau entrant dans le radiateur,
      // 3. tuyau dont l'autre extrémité est la plus proche du circulateur / V3V,
      // 4. température la plus chaude en dernier recours.
      const scoredSupplies = edgeTempsKnown.map((item: any) => {
        const edgeRole = roleOfEdge(item.edge);
        const otherId = otherNodeIdOfEdge(item.edge, emitter.id);
        const roleScore =
          edgeRole === 'chauffage' ? 0 : edgeRole === 'retour' ? 5000 : 1000;
        const directionScore = item.edge.to === emitter.id ? 0 : 400;
        const anchorScore = distanceToSupplyAnchors(otherId);
        const tempScore = -Number(item.temp ?? 0) * 0.01;
        return {
          ...item,
          score: roleScore + directionScore + anchorScore + tempScore,
        };
      });
      const supply = scoredSupplies.sort(
        (a: any, b: any) => a.score - b.score
      )[0];
      const supplyTemp = Number(supply.temp);
      const settings = emitter.settings || {};
      const roomTemp = Number(
        roomStates[emitter.id]?.temp ??
          settings.initialRoomTemp ??
          settings.roomTemp ??
          systemSettings.defaultEmitterRoomTemp ??
          systemSettings.indoorTemp ??
          emitterComp.roomTemp ??
          20
      );
      const nodeFlowRateLph = getEstimatedNodeFlowLph(emitter, calcFlowRate);
      const nominalPowerW = Number(settings.powerW ?? emitterComp.powerW ?? 0);
      const designDeltaT = Math.max(
        1,
        Number(
          settings.designDeltaT ??
            emitterComp.designDeltaT ??
            Number(systemSettings.sizingDeltaT ?? 20)
        )
      );
      const exponent = Number(settings.exponent ?? emitterComp.exponent ?? 1.3);
      const emitterModel = String(
        settings.emitterModel ?? emitterComp.emitterModel ?? 'fixed'
      );
      const availableDelta = Math.max(0, supplyTemp - roomTemp);
      const requestedPowerW =
        emitterModel === 'nominalCurve'
          ? nominalPowerW *
            Math.pow(availableDelta / Math.max(1, designDeltaT), exponent)
          : nominalPowerW;
      const maxExtractableW =
        nodeFlowRateLph > 0 ? nodeFlowRateLph * CP_WATER * availableDelta : 0;
      const realPowerW = Math.max(
        0,
        Math.min(requestedPowerW, maxExtractableW)
      );
      const deltaTWater =
        nodeFlowRateLph > 0 ? realPowerW / (nodeFlowRateLph * CP_WATER) : 0;
      const returnTemp = Math.max(roomTemp, supplyTemp - deltaTWater);

      nTemps[emitter.id] = returnTemp;
      nodePowers[emitter.id] = realPowerW / 1000;
      nodeRooms[emitter.id] = roomTemp;
      const heatLossWK = Number(
        settings.heatLossWK ??
          systemSettings.defaultHeatLossWK ??
          DEFAULT_SYSTEM_SETTINGS.defaultHeatLossWK
      );
      const outdoorTemp = Number(
        systemSettings.outdoorTemp ?? DEFAULT_SYSTEM_SETTINGS.outdoorTemp
      );
      nodeLosses[emitter.id] =
        Math.max(0, heatLossWK * (roomTemp - outdoorTemp)) / 1000;

      // Dans un schéma dessiné par l'utilisateur, le rôle départ / retour peut être mal renseigné.
      // On prend donc le tuyau le plus chaud raccordé au radiateur comme arrivée départ.
      // Tous les autres tuyaux raccordés à ce radiateur deviennent des sorties retour calculées,
      // même si leur rôle visuel est encore resté sur "chauffage".
      const targetReturnEdges = connected.filter(
        (edge: any) => edge.id !== supply.edge.id
      );

      targetReturnEdges.forEach((edge: any) => {
        returnEdgeTemps[edge.id] = returnTemp;
        detectedEmitterReturnEdgeIds.add(edge.id);
      });

      // Cas fréquent en dessin : un seul tuyau logique touche l'émetteur, parce que le second retour
      // a été tracé visuellement en croisant ou en passant très près sans vrai repiquage logique.
      // On ne peut pas inventer un réseau absent, mais on force au minimum la température affichée
      // du radiateur à correspondre au retour calculé, et le panneau signale la logique de branche.
    });

    // Propagation dans le collecteur retour : les tronçons de retour qui se touchent prennent la moyenne
    // des retours déjà calculés, ce qui permet de lire une température de retour réaliste sur la ligne commune.
    for (let pass = 0; pass < 30; pass++) {
      let returnChanged = false;
      const returnCandidateEdges = edges.filter((edge: any) =>
        isActiveHeatingEdge(edge)
      );
      returnCandidateEdges.forEach((edge: any) => {
        const shouldConsider =
          roleOfEdge(edge) === 'retour' ||
          detectedEmitterReturnEdgeIds.has(edge.id) ||
          returnEdgeTemps[edge.id] !== undefined;
        if (!shouldConsider) {
          // Un tuyau départ peut malgré tout devenir retour s'il est dans la continuité d'un retour déjà calculé
          // via un vrai point de passage ou un collecteur.
          const touchesKnownReturn = returnCandidateEdges.some(
            (other: any) =>
              other.id !== edge.id &&
              returnEdgeTemps[other.id] !== undefined &&
              sharePropagatingNode(edge, other)
          );
          if (!touchesKnownReturn) return;
        }
        const connectedTemps: number[] = [];
        returnCandidateEdges.forEach((other: any) => {
          if (other.id === edge.id) return;
          if (
            sharePropagatingNode(edge, other) &&
            returnEdgeTemps[other.id] !== undefined
          )
            connectedTemps.push(returnEdgeTemps[other.id]);
        });
        const ownEmitterTemps = [edge.from, edge.to]
          .filter((nodeId) => isEmitterNodeId(nodeId))
          .map((nodeId) => nTemps[nodeId])
          .filter((value) => value !== undefined && !Number.isNaN(value));
        connectedTemps.push(...ownEmitterTemps);
        if (connectedTemps.length > 0) {
          const nextTemp =
            connectedTemps.reduce((sum, value) => sum + value, 0) /
            connectedTemps.length;
          if (
            returnEdgeTemps[edge.id] === undefined ||
            Math.abs(returnEdgeTemps[edge.id] - nextTemp) > 0.02
          ) {
            returnEdgeTemps[edge.id] = nextTemp;
            returnChanged = true;
          }
        }
      });
      if (!returnChanged) break;
    }

    Object.entries(returnEdgeTemps).forEach(([edgeId, temp]) => {
      eTemps[edgeId] = temp;
    });

    nodes.forEach((node: any) => {
      const comp = COMPONENT_TYPES[node.type?.toUpperCase?.()];
      if (
        !comp ||
        comp.category === 'GENERATORS' ||
        comp.category === 'EMITTERS' ||
        node.type === 'pump'
      )
        return;
      const touchingReturnTemps = edges
        .filter(
          (edge: any) =>
            (edge.from === node.id || edge.to === node.id) &&
            returnEdgeTemps[edge.id] !== undefined
        )
        .map((edge: any) => returnEdgeTemps[edge.id]);
      if (touchingReturnTemps.length > 0) {
        nTemps[node.id] =
          touchingReturnTemps.reduce((sum, value) => sum + value, 0) /
          touchingReturnTemps.length;
      }
    });

    // Sécurité pédagogique : un réseau de chauffage fermé reste au minimum à sa pression statique de remplissage.
    // Cela évite d'afficher 0 bar sur une boucle fermée correctement remplie, même si l'eau de ville n'est pas branchée en débit continu.
    nodes.forEach((n: any) => {
      if (
        nodeTouchesClosedHeatingLoop(n.id) &&
        (nPressures[n.id] === undefined ||
          nPressures[n.id] < staticHeatingPressureBar)
      ) {
        nPressures[n.id] = staticHeatingPressureBar;
        waterNodesSet.add(n.id);
      }
    });
    edges.forEach((e: any) => {
      const role = roleOfEdge(e);
      if (
        (role === 'chauffage' || role === 'retour') &&
        (ePressures[e.id] === undefined ||
          ePressures[e.id] < staticHeatingPressureBar)
      ) {
        ePressures[e.id] = staticHeatingPressureBar;
      }
    });

    return {
      nodeTemps: nTemps,
      nodePressures: nPressures,
      edgeTemps: eTemps,
      edgePressures: ePressures,
      pipeResults: pipeDetails,
      waterNodes: waterNodesSet,
      totalPressureDrop: calcPressureDrop,
      totalPipePressureDrop: calcPipeDrop,
      totalComponentPressureDrop: calcComponentDrop,
      pumpAvailablePressure: availablePumpPressure,
      effectiveFlowRate: calcFlowRate,
      nodeThermalPowers: nodePowers,
      nodeRoomTemps: nodeRooms,
      nodeRoomLosses: nodeLosses,
      nodeFlowRates,
    };
  }, [nodes, edges, isSimulating, systemSettings, roomStates]);

  useEffect(() => {
    edgesRef.current = edges;
  }, [edges]);
  useEffect(() => {
    edgeTempsRef.current = edgeTemps;
  }, [edgeTemps]);

  useEffect(() => {
    if (!isSimulating) return;
    const interval = window.setInterval(() => {
      setRoomStates((prev) => {
        let changed = false;
        const next: { [key: string]: { temp: number } } = { ...prev };
        nodes.forEach((node: any) => {
          const comp = COMPONENT_TYPES[node.type?.toUpperCase?.()];
          if (!comp || comp.category !== 'EMITTERS') return;
          const settings = node.settings || {};
          const initialRoomTemp = Number(
            settings.initialRoomTemp ??
              settings.roomTemp ??
              systemSettings.defaultEmitterRoomTemp ??
              systemSettings.indoorTemp ??
              comp.roomTemp ??
              20
          );
          const currentTemp = Number(next[node.id]?.temp ?? initialRoomTemp);
          const powerW = Number(
            ((nodeThermalPowers as any)[node.id] ?? 0) * 1000
          );
          const heatLossWK = Math.max(
            0,
            Number(
              settings.heatLossWK ??
                systemSettings.defaultHeatLossWK ??
                DEFAULT_SYSTEM_SETTINGS.defaultHeatLossWK
            )
          );
          const thermalCapacityKWhK = Math.max(
            0.1,
            Number(
              settings.thermalCapacityKWhK ??
                systemSettings.defaultThermalCapacityKWhK ??
                DEFAULT_SYSTEM_SETTINGS.defaultThermalCapacityKWhK
            )
          );
          const outdoorTemp = Number(
            systemSettings.outdoorTemp ?? DEFAULT_SYSTEM_SETTINGS.outdoorTemp
          );
          const simulatedHours =
            Math.max(
              1,
              Number(
                systemSettings.simulationSpeed ??
                  DEFAULT_SYSTEM_SETTINGS.simulationSpeed
              )
            ) / 3600;
          const lossesW = heatLossWK * (currentTemp - outdoorTemp);
          const netW = powerW - lossesW;
          const newTemp = clamp(
            currentTemp +
              ((netW / 1000) * simulatedHours) / thermalCapacityKWhK,
            -20,
            60
          );
          if (Math.abs(newTemp - currentTemp) > 0.005) {
            next[node.id] = { temp: newTemp };
            changed = true;
          }
        });
        Object.keys(next).forEach((id) => {
          if (!nodes.some((n: any) => n.id === id)) {
            delete next[id];
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isSimulating, nodes, nodeThermalPowers, systemSettings]);

  // --- REGULATEUR PID ---
  useEffect(() => {
    if (!isSimulating) return;
    const interval = setInterval(() => {
      setNodes((prev: any[]) => {
        let changed = false;
        const next = prev.map((n: any) => {
          if (n.type === 'valve_3w' && n.settings?.autoMode) {
            const target =
              n.settings.targetTemp ?? COMPONENT_TYPES.VALVE_3W.targetTemp;
            const currentRatio = n.settings.mixRatio ?? 50;

            const incoming = edgesRef.current.filter((e: any) => e.to === n.id);
            if (incoming.length >= 2) {
              const tA = edgeTempsRef.current[incoming[0].id] || 15;
              const tB = edgeTempsRef.current[incoming[1].id] || 15;

              let idealRatio = currentRatio;
              if (Math.abs(tA - tB) > 0.5) {
                idealRatio = (100 * (target - tB)) / (tA - tB);
                idealRatio = Math.max(0, Math.min(100, idealRatio));
              } else {
                idealRatio = tA < target ? 100 : 0;
              }

              if (Math.abs(idealRatio - currentRatio) > 0.5) {
                const newRatio =
                  currentRatio + (idealRatio - currentRatio) * 0.15;
                changed = true;
                return {
                  ...n,
                  settings: { ...n.settings, mixRatio: newRatio },
                };
              }
            }
          }
          return n;
        });
        return changed ? next : prev;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [isSimulating]);

  // --- ECHELLE DE COULEUR ---
  const { globalMin, globalMax } = useMemo(() => {
    const allTemps = [
      ...Object.values(nodeTemps),
      ...Object.values(edgeTemps),
    ].filter((t: any) => t !== undefined && !isNaN(t)) as number[];
    if (allTemps.length === 0) return { globalMin: 15, globalMax: 55 };
    let min = Math.min(...allTemps);
    let max = Math.max(...allTemps);
    if (max === min) max = min + 1;
    return { globalMin: min, globalMax: max };
  }, [nodeTemps, edgeTemps]);

  const getDynamicTempColor = (temp: number | undefined) => {
    if (temp === undefined || isNaN(temp)) return '#cbd5e1';
    // Échelle fixe métier : 35 °C doit être tiède, donc jaune/orange, pas bleu.
    const stops = [
      { t: 5, c: [29, 78, 216] }, // très froid
      { t: 15, c: [37, 99, 235] }, // EF / froid
      { t: 25, c: [34, 197, 94] }, // eau tempérée
      { t: 35, c: [234, 179, 8] }, // tiède chauffage basse température
      { t: 45, c: [249, 115, 22] }, // chaud
      { t: 60, c: [239, 68, 68] }, // très chaud
      { t: 80, c: [153, 27, 27] }, // sécurité / haute température
    ];
    const value = clamp(temp, stops[0].t, stops[stops.length - 1].t);
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i];
      const b = stops[i + 1];
      if (value >= a.t && value <= b.t) {
        const ratio = (value - a.t) / (b.t - a.t);
        return interpolateColor(a.c, b.c, ratio);
      }
    }
    return interpolateColor(
      stops[stops.length - 1].c,
      stops[stops.length - 1].c,
      1
    );
  };

  // --- INTERACTIONS SOURIS ---
  const getClientPos = (e: any) => {
    return {
      x: e.touches ? e.touches[0].clientX : e.clientX,
      y: e.touches ? e.touches[0].clientY : e.clientY,
    };
  };

  const getMousePos = (e: any) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const client = getClientPos(e);
    const pt = svg.createSVGPoint();
    pt.x = client.x;
    pt.y = client.y;
    const svgPoint = pt.matrixTransform(ctm.inverse());
    return { x: svgPoint.x, y: svgPoint.y };
  };

  const getNearestMagnetTarget = (
    pos: { x: number; y: number },
    options: { ignoreNodeId?: string | null } = {}
  ) => {
    const ignoreNodeId = options.ignoreNodeId ?? null;
    let best: any = null;

    nodes.forEach((node: any) => {
      if (node.id === ignoreNodeId || isMeasureComponentType(node.type)) return;
      const distance = Math.hypot(pos.x - node.x, pos.y - node.y);
      if (distance <= 36 && (!best || distance < best.distance)) {
        best = { type: 'node', node, distance, x: node.x, y: node.y };
      }
    });

    edges.forEach((edge: any) => {
      if (edge.from === ignoreNodeId || edge.to === ignoreNodeId) return;
      const n1 = nodes.find((n: any) => n.id === edge.from);
      const n2 = nodes.find((n: any) => n.id === edge.to);
      if (!n1 || !n2) return;
      const point = getClosestPointOnEdge(edge, pos.x, pos.y, n1, n2);
      if (point.distance <= 28 && (!best || point.distance < best.distance)) {
        best = {
          type: 'edge',
          edge,
          distance: point.distance,
          x: point.x,
          y: point.y,
        };
      }
    });

    return best;
  };

  const connectCurrentPipeToNode = (targetNode: any) => {
    if (!connectingFrom) {
      setConnectingFrom(targetNode.id);
      setSelectedNode(targetNode.id);
      setSelectedEdge(null);
      return;
    }
    if (connectingFrom === targetNode.id) return;
    const fromNode = nodes.find((n: any) => n.id === connectingFrom);
    const role = getDefaultEdgeRoleByTypes(fromNode?.type, targetNode.type);
    setEdges((prev: any[]) => [
      ...prev,
      {
        id: 'edge_' + Date.now(),
        from: connectingFrom,
        to: targetNode.id,
        settings: getSelectedPipeSettings(role),
      },
    ]);
    setConnectingFrom(null);
    setSelectedNode(null);
    setSelectedEdge(null);
  };

  const connectCurrentPipeToEdge = (
    edge: any,
    pos: { x: number; y: number }
  ) => {
    const tap = createTapJointOnEdge(edge, pos);
    if (!tap) return;
    if (!connectingFrom) {
      setConnectingFrom(tap.joint.id);
      setSelectedNode(tap.joint.id);
      setSelectedEdge(null);
      return;
    }
    if (connectingFrom !== tap.joint.id) {
      setEdges((prevEdges: any[]) => [
        ...prevEdges,
        {
          id: 'edge_' + Date.now() + '_bypass',
          from: connectingFrom,
          to: tap.joint.id,
          settings: getSelectedPipeSettings(tap.inheritedSettings?.role),
        },
      ]);
      setConnectingFrom(null);
      setSelectedNode(null);
      setSelectedEdge(null);
    }
  };

  const getEdgeRoleKey = (edge: any, n1?: any, n2?: any) => {
    const pipeInfo = (pipeResults as any)[edge.id];
    return (
      pipeInfo?.role ??
      edge.settings?.role ??
      getDefaultEdgeRoleByTypes(n1?.type, n2?.type)
    );
  };

  const getEdgeSegmentsFor = (edge: any, n1: any, n2: any) => {
    const routeMode = (edge.settings?.routeMode ?? 'auto') as RouteMode;
    const roleKey = getEdgeRoleKey(edge, n1, n2);
    const waypoints = Array.isArray(edge.settings?.waypoints)
      ? edge.settings.waypoints.filter(
          (w: any) => Number.isFinite(w?.x) && Number.isFinite(w?.y)
        )
      : [];

    const routePoints = [
      { id: edge.from, x: n1.x, y: n1.y },
      ...waypoints.map((w: any) => ({ id: w.id, x: w.x, y: w.y })),
      { id: edge.to, x: n2.x, y: n2.y },
    ];

    const allSegments: RouteSegment[] = [];
    for (let i = 0; i < routePoints.length - 1; i++) {
      const a = routePoints[i];
      const b = routePoints[i + 1];
      const ignoreIds = [
        edge.from,
        edge.to,
        ...waypoints.map((w: any) => w.id),
      ].filter(Boolean);
      const segmentPart = getSmartOrthogonalSegments(
        a.x,
        a.y,
        b.x,
        b.y,
        routeMode,
        nodes,
        ignoreIds,
        roleKey
      );
      allSegments.push(...segmentPart);
    }

    return simplifySegments(allSegments);
  };

  const getEdgePathFor = (edge: any, n1: any, n2: any) =>
    segmentsToPath(getEdgeSegmentsFor(edge, n1, n2));

  const getClosestPointOnEdge = (
    edge: any,
    x: number,
    y: number,
    n1?: any,
    n2?: any
  ) => {
    const fromNode = n1 ?? nodes.find((n: any) => n.id === edge.from);
    const toNode = n2 ?? nodes.find((n: any) => n.id === edge.to);
    if (!fromNode || !toNode)
      return { x, y, distance: Number.POSITIVE_INFINITY };
    return getClosestPointOnSegments(
      x,
      y,
      getEdgeSegmentsFor(edge, fromNode, toNode)
    );
  };

  const getDistanceToEdgeFor = (
    edge: any,
    x: number,
    y: number,
    n1?: any,
    n2?: any
  ) => {
    return getClosestPointOnEdge(edge, x, y, n1, n2).distance;
  };

  const createTapJointOnEdge = (
    edgeToTap: any,
    pos: { x: number; y: number }
  ) => {
    const n1 = nodes.find((n: any) => n.id === edgeToTap.from);
    const n2 = nodes.find((n: any) => n.id === edgeToTap.to);
    if (!n1 || !n2) return null;

    const tapPoint = getClosestPointOnEdge(edgeToTap, pos.x, pos.y, n1, n2);
    const newJoint = {
      id: 'node_tap_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      type: 'joint',
      x: tapPoint.x,
      y: tapPoint.y,
      state: 'open',
      settings: { label: 'Piquage' },
    };

    const inheritedSettings = { ...(edgeToTap.settings || {}) };
    const splitSettings = getSplitPipeSettings(edgeToTap, newJoint, nodes);
    setNodes((prev: any[]) => [...prev, newJoint]);
    setEdges((prevEdges: any[]) => {
      const remainingEdges = prevEdges.filter(
        (edge: any) => edge.id !== edgeToTap.id
      );
      return [
        ...remainingEdges,
        {
          id: 'edge_' + Date.now() + '_tap_1',
          from: edgeToTap.from,
          to: newJoint.id,
          settings: { ...splitSettings.first },
        },
        {
          id: 'edge_' + Date.now() + '_tap_2',
          from: newJoint.id,
          to: edgeToTap.to,
          settings: { ...splitSettings.second },
        },
      ];
    });

    return { joint: newJoint, inheritedSettings };
  };

  const getSelectedPipeSettings = (roleOverride?: string) => {
    const materialKey = String(selectedPipeSettings.material ?? 'multicouche');
    return {
      role: roleOverride ?? selectedPipeSettings.role ?? 'chauffage',
      routeMode: selectedPipeSettings.routeMode ?? 'auto',
      material: materialKey,
      diameterMm: Number(
        selectedPipeSettings.diameterMm ??
          getDefaultDiameterForMaterial(materialKey)
      ),
      roughnessMm: Number(
        selectedPipeSettings.roughnessMm ??
          PIPE_MATERIALS[materialKey]?.roughnessMm ??
          0.007
      ),
      lengthM: Number(selectedPipeSettings.lengthM ?? 5),
      minorK: Number(selectedPipeSettings.minorK ?? 0),
    };
  };

  const selectPipePreset = (materialKey: string, diameterMm: number) => {
    setSelectedPipeSettings((prev: any) => ({
      ...prev,
      material: materialKey,
      diameterMm,
      roughnessMm: PIPE_MATERIALS[materialKey]?.roughnessMm ?? 0.007,
    }));
    setMode('add_edge');
    setConnectingFrom(null);
  };

  const handleEdgeMouseDown = (e: React.MouseEvent, edge: any) => {
    e.stopPropagation();
    const pos = getMousePos(e);

    if (mode === 'measure_cable' && measurementCableFrom) {
      setNodes((prev: any[]) =>
        prev.map((n: any) =>
          n.id === measurementCableFrom
            ? {
                ...n,
                settings: {
                  ...(n.settings || {}),
                  attachedEdgeId: edge.id,
                  attachedNodeId: null,
                },
              }
            : n
        )
      );
      setSelectedNode(measurementCableFrom);
      setSelectedEdge(null);
      setMeasurementCableFrom(null);
      setMode('select');
      return;
    }

    if (mode === 'add_edge') {
      connectCurrentPipeToEdge(edge, pos);
      return;
    }

    if (mode === 'select') {
      setShowSystemConfigPanel(false);
      setSelectedEdge(edge.id);
      setSelectedNode(null);
      setPressedEdge({ edge, pos });
    }
  };

  const detachMeasureNodeFromNetwork = (nodeId: string) => {
    const node = nodes.find((n: any) => n.id === nodeId);
    if (!node || !isMeasureComponentType(node.type)) return;
    const connectedEdges = edges.filter(
      (e: any) => e.from === nodeId || e.to === nodeId
    );
    if (connectedEdges.length === 0) return;

    setEdges((prevEdges: any[]) => {
      const remaining = prevEdges.filter(
        (e: any) => e.from !== nodeId && e.to !== nodeId
      );
      if (connectedEdges.length === 2) {
        const end1 =
          connectedEdges[0].from === nodeId
            ? connectedEdges[0].to
            : connectedEdges[0].from;
        const end2 =
          connectedEdges[1].from === nodeId
            ? connectedEdges[1].to
            : connectedEdges[1].from;
        if (end1 && end2 && end1 !== end2) {
          return [
            ...remaining,
            {
              id: 'edge_' + Date.now() + '_measure_detach',
              from: end1,
              to: end2,
              settings: {
                ...(connectedEdges[0].settings ||
                  connectedEdges[1].settings ||
                  {}),
              },
            },
          ];
        }
      }
      return remaining;
    });
  };

  const handleSVGMouseDown = (e: any) => {
    if (mode === 'add_node') {
      const pos = getMousePos(e);
      const newNode = {
        id: 'node_' + Date.now(),
        type: selectedNodeType,
        x: Math.round(pos.x / 20) * 20,
        y: Math.round(pos.y / 20) * 20,
        state: 'open',
        settings: {},
      };

      const selectedComp = COMPONENT_TYPES[selectedNodeType.toUpperCase()];
      const isMeasureTool = Boolean(selectedComp?.measure);
      const intersectedEdge = isMeasureTool
        ? null
        : findIntersectingEdge(newNode.x, newNode.y);
      if (intersectedEdge) {
        splitEdgeWithNode(intersectedEdge, newNode);
      } else {
        setNodes([...nodes, newNode]);
      }
      setMode('select');
      setSelectedNode(newNode.id);
    } else if (mode === 'select') {
      setSelectedNode(null);
      setSelectedEdge(null);
      const client = getClientPos(e);
      panStartRef.current = {
        clientX: client.x,
        clientY: client.y,
        viewBox: { ...viewBox },
      };
      setIsPanningCanvas(true);
    } else if (mode === 'measure_cable') {
      setMeasurementCableFrom(null);
      setMode('select');
    } else if (mode === 'add_edge') {
      const pos = getMousePos(e);
      const magnet = getNearestMagnetTarget(pos, {
        ignoreNodeId: connectingFrom,
      });
      if (magnet?.type === 'node') {
        connectCurrentPipeToNode(magnet.node);
        return;
      }
      if (magnet?.type === 'edge') {
        connectCurrentPipeToEdge(magnet.edge, { x: magnet.x, y: magnet.y });
        return;
      }
      // Un clic vraiment dans le vide annule le tuyau en cours, sans quitter le mode tuyau.
      setConnectingFrom(null);
      setSelectedNode(null);
      setSelectedEdge(null);
    }
  };

  const handleNodeMouseDown = (e: React.MouseEvent, node: any) => {
    e.stopPropagation();

    // Mode branchement d'un câble de mesure : on peut viser directement un équipement.
    // Le câble ne crée pas de tuyau et ne modifie pas le réseau hydraulique.
    if (mode === 'measure_cable' && measurementCableFrom) {
      if (node.id === measurementCableFrom) return;
      setNodes((prev: any[]) =>
        prev.map((n: any) =>
          n.id === measurementCableFrom
            ? {
                ...n,
                settings: {
                  ...(n.settings || {}),
                  attachedNodeId: node.id,
                  attachedEdgeId: null,
                },
              }
            : n
        )
      );
      setSelectedNode(measurementCableFrom);
      setSelectedEdge(null);
      setMeasurementCableFrom(null);
      setMode('select');
      return;
    }

    if (mode === 'select') {
      if (node.type === 'joint') {
        const connectedEdges = edges.filter(
          (edge: any) => edge.from === node.id || edge.to === node.id
        );
        const sameLogicalPipeEdges = connectedEdges.filter((edge: any) => {
          const groupId = edge.settings?.pipeGroupId;
          return (
            groupId &&
            connectedEdges.some(
              (other: any) =>
                other.id !== edge.id && other.settings?.pipeGroupId === groupId
            )
          );
        });
        if (sameLogicalPipeEdges.length > 0) {
          setSelectedEdge(sameLogicalPipeEdges[0].id);
          setSelectedNode(null);
          setDraggingNode(null);
          return;
        }
      }
      if (isMeasureComponentType(node.type))
        detachMeasureNodeFromNetwork(node.id);
      setSelectedNode(node.id);
      setSelectedEdge(null);
      setDraggingNode(node.id);
      const pos = getMousePos(e);
      setOffset({ x: pos.x - node.x, y: pos.y - node.y });
    } else if (mode === 'add_edge') {
      connectCurrentPipeToNode(node);
    }
  };

  const handleMouseMove = (e: any) => {
    if (
      isPanningCanvas &&
      panStartRef.current &&
      mode === 'select' &&
      !draggingNode &&
      !pressedEdge &&
      !draggingWaypoint
    ) {
      const svg = svgRef.current;
      if (!svg) return;
      const client = getClientPos(e);
      const scaleX =
        panStartRef.current.viewBox.width /
        Math.max(1, svg.clientWidth || panStartRef.current.viewBox.width);
      const scaleY =
        panStartRef.current.viewBox.height /
        Math.max(1, svg.clientHeight || panStartRef.current.viewBox.height);
      setViewBox({
        ...panStartRef.current.viewBox,
        x:
          panStartRef.current.viewBox.x -
          (client.x - panStartRef.current.clientX) * scaleX,
        y:
          panStartRef.current.viewBox.y -
          (client.y - panStartRef.current.clientY) * scaleY,
      });
      return;
    }

    if (pressedEdge && mode === 'select') {
      const pos = getMousePos(e);
      if (
        Math.hypot(pos.x - pressedEdge.pos.x, pos.y - pressedEdge.pos.y) > 5
      ) {
        const waypointId =
          'wp_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
        const snappedX = Math.round(pos.x / 20) * 20;
        const snappedY = Math.round(pos.y / 20) * 20;
        const targetEdgeId = pressedEdge.edge.id;

        setEdges((prevEdges: any[]) =>
          prevEdges.map((edge: any) => {
            if (edge.id !== targetEdgeId) return edge;
            const currentSettings = edge.settings || {};
            const currentWaypoints = Array.isArray(currentSettings.waypoints)
              ? currentSettings.waypoints
              : [];
            return {
              ...edge,
              settings: {
                ...currentSettings,
                waypoints: [
                  ...currentWaypoints,
                  { id: waypointId, x: snappedX, y: snappedY },
                ],
              },
            };
          })
        );

        setSelectedEdge(targetEdgeId);
        setSelectedNode(null);
        setDraggingWaypoint({
          edgeId: targetEdgeId,
          waypointId,
          offsetX: pos.x - snappedX,
          offsetY: pos.y - snappedY,
        });
        setPressedEdge(null);
        return;
      }
    }

    if (draggingWaypoint && mode === 'select') {
      const pos = getMousePos(e);
      setEdges((prevEdges: any[]) =>
        prevEdges.map((edge: any) => {
          if (edge.id !== draggingWaypoint.edgeId) return edge;
          const currentSettings = edge.settings || {};
          const currentWaypoints = Array.isArray(currentSettings.waypoints)
            ? currentSettings.waypoints
            : [];
          return {
            ...edge,
            settings: {
              ...currentSettings,
              waypoints: currentWaypoints.map((w: any) =>
                w.id === draggingWaypoint.waypointId
                  ? {
                      ...w,
                      x:
                        Math.round((pos.x - draggingWaypoint.offsetX) / 20) *
                        20,
                      y:
                        Math.round((pos.y - draggingWaypoint.offsetY) / 20) *
                        20,
                    }
                  : w
              ),
            },
          };
        })
      );
      return;
    }

    if (draggingNode && mode === 'select') {
      const pos = getMousePos(e);
      setNodes((nodes: any[]) =>
        nodes.map((n: any) => {
          if (n.id === draggingNode) {
            return {
              ...n,
              x: Math.round((pos.x - offset.x) / 20) * 20,
              y: Math.round((pos.y - offset.y) / 20) * 20,
            };
          }
          return n;
        })
      );
    }
  };

  const findIntersectingEdge = (
    nx: number,
    ny: number,
    ignoreNodeId: string | null = null
  ) => {
    let minD = 25;
    let found = null;
    edges.forEach((edge: any) => {
      if (edge.from === ignoreNodeId || edge.to === ignoreNodeId) return;
      const n1 = nodes.find((n: any) => n.id === edge.from);
      const n2 = nodes.find((n: any) => n.id === edge.to);
      if (n1 && n2) {
        const d = getDistanceToEdgeFor(edge, nx, ny, n1, n2);
        if (d < minD) {
          minD = d;
          found = edge;
        }
      }
    });
    return found;
  };

  const splitEdgeWithNode = (edgeToSplit: any, nodeToInsert: any) => {
    if (!nodes.find((n: any) => n.id === nodeToInsert.id))
      setNodes((prev: any[]) => [...prev, nodeToInsert]);
    setEdges((prevEdges: any[]) => {
      const remainingEdges = prevEdges.filter(
        (e: any) => e.id !== edgeToSplit.id
      );
      const splitSettings = getSplitPipeSettings(
        edgeToSplit,
        nodeToInsert,
        nodes
      );
      return [
        ...remainingEdges,
        {
          id: 'edge_' + Date.now() + '_1',
          from: edgeToSplit.from,
          to: nodeToInsert.id,
          settings: splitSettings.first,
        },
        {
          id: 'edge_' + Date.now() + '_2',
          from: nodeToInsert.id,
          to: edgeToSplit.to,
          settings: splitSettings.second,
        },
      ];
    });
  };

  const handleMouseUp = () => {
    if (isPanningCanvas) {
      setIsPanningCanvas(false);
      panStartRef.current = null;
    }
    if (pressedEdge) setPressedEdge(null);
    if (draggingWaypoint) setDraggingWaypoint(null);
    if (draggingNode) {
      const node = nodes.find((n: any) => n.id === draggingNode);
      if (node && node.type !== 'joint') {
        const intersectedEdge = findIntersectingEdge(node.x, node.y, node.id);
        if (intersectedEdge) splitEdgeWithNode(intersectedEdge, node);
      }
    }
    setDraggingNode(null);
  };

  const deleteSelection = () => {
    if (selectedNode) {
      const node = nodes.find((n: any) => n.id === selectedNode);
      if (node && node.type === 'joint') {
        const connectedEdges = edges.filter(
          (e: any) => e.from === selectedNode || e.to === selectedNode
        );
        if (connectedEdges.length === 2) {
          const end1 =
            connectedEdges[0].from === selectedNode
              ? connectedEdges[0].to
              : connectedEdges[0].from;
          const end2 =
            connectedEdges[1].from === selectedNode
              ? connectedEdges[1].to
              : connectedEdges[1].from;
          setEdges((prev: any[]) => [
            ...prev.filter(
              (e: any) => e.from !== selectedNode && e.to !== selectedNode
            ),
            {
              id: 'edge_' + Date.now(),
              from: end1,
              to: end2,
              settings: { ...(connectedEdges[0].settings || {}) },
            },
          ]);
          setNodes((prev: any[]) =>
            prev.filter((n: any) => n.id !== selectedNode)
          );
          setSelectedNode(null);
          return;
        }
      }
      setNodes((prev: any[]) => prev.filter((n: any) => n.id !== selectedNode));
      setEdges((prev: any[]) =>
        prev.filter(
          (edge: any) => edge.from !== selectedNode && edge.to !== selectedNode
        )
      );
      setSelectedNode(null);
    } else if (selectedEdge) {
      setEdges((prev: any[]) =>
        prev.filter((edge: any) => edge.id !== selectedEdge)
      );
      setSelectedEdge(null);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tagName = ((e.target as HTMLElement)?.tagName || '').toUpperCase();
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tagName)) return;

      if (e.key === 'Escape') {
        setConnectingFrom(null);
        setMeasurementCableFrom(null);
        setPressedEdge(null);
        setDraggingNode(null);
        setDraggingWaypoint(null);
        if (
          mode === 'add_node' ||
          mode === 'measure_cable' ||
          (mode === 'add_edge' && !connectingFrom)
        ) {
          setMode('select');
        }
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') deleteSelection();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedNode, selectedEdge, mode, connectingFrom]);

  const updateSystemSetting = (key: string, value: any) => {
    setSystemSettings((prev: any) => ({ ...prev, [key]: value }));
  };

  const updateNodeSetting = (nodeId: string, key: string, value: any) => {
    setNodes((nodes: any[]) =>
      nodes.map((n: any) =>
        n.id === nodeId
          ? { ...n, settings: { ...(n.settings || {}), [key]: value } }
          : n
      )
    );
  };

  const updateNodeSettings = (nodeId: string, patch: any) => {
    setNodes((nodes: any[]) =>
      nodes.map((n: any) =>
        n.id === nodeId
          ? { ...n, settings: { ...(n.settings || {}), ...patch } }
          : n
      )
    );
  };

  const updateEdgeSettings = (edgeId: string, patch: any) => {
    setEdges((edges: any[]) =>
      edges.map((e: any) =>
        e.id === edgeId
          ? { ...e, settings: { ...(e.settings || {}), ...patch } }
          : e
      )
    );
  };

  const normalizeImplicitTeeConnections = (sourceEdges: any[]) => {
    // Objectif métier : un piquage en T doit couper la conduite principale en autant de vrais tronçons
    // qu'il y a de départs de branche. Un simple point de passage graphique ne coupe rien, mais un
    // noeud de type joint posé sur un tuyau doit devenir un vrai point de raccordement hydraulique.
    let normalized = [...sourceEdges];
    let changed = true;
    let guard = 0;

    while (changed && guard < 120) {
      changed = false;
      guard += 1;

      outerLoop: for (const edge of normalized) {
        const n1 = nodes.find((n: any) => n.id === edge.from);
        const n2 = nodes.find((n: any) => n.id === edge.to);
        if (!n1 || !n2) continue;

        const pipeRole = String(
          edge.settings?.role ?? getDefaultEdgeRoleByTypes(n1.type, n2.type)
        );
        if (pipeRole !== 'chauffage' && pipeRole !== 'retour') continue;

        const jointNodes = nodes.filter((node: any) => {
          if (!node || node.type !== 'joint') return false;
          if (node.id === edge.from || node.id === edge.to) return false;
          // On évite de traiter un point isolé qui n'appartient à aucune branche.
          const connectedCount = normalized.filter(
            (candidate: any) =>
              candidate.from === node.id || candidate.to === node.id
          ).length;
          return connectedCount > 0;
        });

        for (const joint of jointNodes) {
          const closest = getClosestPointOnEdge(edge, joint.x, joint.y, n1, n2);
          if (!Number.isFinite(closest.distance) || closest.distance > 6)
            continue;

          // Si le point est visuellement au bout du tuyau, ce n'est pas un piquage au milieu.
          const distFrom = Math.hypot(joint.x - n1.x, joint.y - n1.y);
          const distTo = Math.hypot(joint.x - n2.x, joint.y - n2.y);
          if (distFrom < 8 || distTo < 8) continue;

          const splitSettings = getSplitPipeSettings(edge, joint, nodes);
          normalized = [
            ...normalized.filter((candidate: any) => candidate.id !== edge.id),
            {
              id: `${edge.id}_tee_${joint.id}_1`,
              from: edge.from,
              to: joint.id,
              settings: { ...splitSettings.first },
            },
            {
              id: `${edge.id}_tee_${joint.id}_2`,
              from: joint.id,
              to: edge.to,
              settings: { ...splitSettings.second },
            },
          ];
          changed = true;
          break outerLoop;
        }
      }
    }

    return normalized;
  };

  const autoBalanceAllPipes = () => {
    const normalizedEdges = normalizeImplicitTeeConnections(edges);
    const sizingDemands = computeNetworkSizingDemandsW(nodes, normalizedEdges);
    const deltaT = Number(
      systemSettings.sizingDeltaT ?? DEFAULT_SYSTEM_SETTINGS.sizingDeltaT
    );
    const maxVelocity = Number(
      systemSettings.sizingMaxVelocity ??
        DEFAULT_SYSTEM_SETTINGS.sizingMaxVelocity
    );
    const maxPressureLoss = Number(
      systemSettings.sizingMaxPressureLossPaM ??
        DEFAULT_SYSTEM_SETTINGS.sizingMaxPressureLossPaM
    );
    let updatedCount = 0;
    let skippedCount = 0;
    const addedSegments = Math.max(0, normalizedEdges.length - edges.length);

    const balancedEdges = normalizedEdges.map((edge: any) => {
      const role = getEdgeSizingRole(edge, nodes);
      if (role !== 'chauffage' && role !== 'retour') return edge;

      const demandW =
        sizingDemands[edge.id] ??
        estimateDownstreamEmitterDemandW(edge, nodes, edges);
      if (!demandW || demandW <= 0) {
        skippedCount += 1;
        return edge;
      }

      const material =
        edge.settings?.material ??
        selectedPipeSettings.material ??
        'multicouche';
      const suggestion = suggestDiameterFromDemand(
        demandW,
        material,
        deltaT,
        maxVelocity,
        maxPressureLoss,
        0
      );
      if (!suggestion?.option) {
        skippedCount += 1;
        return edge;
      }

      updatedCount += 1;
      return {
        ...edge,
        settings: {
          ...(edge.settings || {}),
          role,
          material,
          diameterMm: suggestion.option.value,
          roughnessMm:
            PIPE_MATERIALS[material]?.roughnessMm ??
            edge.settings?.roughnessMm ??
            0.007,
          autoBalanced: true,
          autoBalancedDemandW: demandW,
          autoBalancedFlowLph: suggestion.designFlowLph,
        },
      };
    });

    setEdges(balancedEdges);
    setAutoBalanceSummary(
      `${updatedCount} tuyau(x) recalibré(s), ${skippedCount} sans demande détectée.${
        addedSegments > 0
          ? ` ${addedSegments} tronçon(s) de piquage ajouté(s).`
          : ''
      }`
    );
    setShowSystemConfigPanel(true);
  };

  const updateEdgeSetting = (edgeId: string, key: string, value: any) => {
    setEdges((edges: any[]) =>
      edges.map((e: any) => {
        if (e.id !== edgeId) return e;
        const currentSettings = e.settings || {};

        if (key === 'material') {
          const materialKey = String(value);
          const nextDiameter = getClosestDiameterForMaterial(
            Number(currentSettings.diameterMm),
            materialKey
          );
          return {
            ...e,
            settings: {
              ...currentSettings,
              material: materialKey,
              diameterMm: nextDiameter,
              roughnessMm: PIPE_MATERIALS[materialKey]?.roughnessMm ?? 0.007,
            },
          };
        }

        return { ...e, settings: { ...currentSettings, [key]: value } };
      })
    );
  };

  const saveAndShare = async () => {
    if (!user) return;
    const newSchemaId =
      schemaId || `schema_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const schemaRef = doc(
      db,
      'artifacts',
      appId,
      'public',
      'data',
      'schemas',
      newSchemaId
    );
    try {
      await setDoc(schemaRef, {
        owner: user.uid,
        updatedAt: new Date().toISOString(),
        nodes,
        edges,
        systemSettings,
      });
      setSchemaId(newSchemaId);
      const url = new URL(window.location.href);
      url.searchParams.set('schema', newSchemaId);
      setShareUrl(url.toString());
      setShareModalOpen(true);
    } catch (err) {
      console.error('Erreur de sauvegarde:', err);
      alert('Erreur lors de la sauvegarde.');
    }
  };

  const networkSizingDemands = useMemo(
    () => computeNetworkSizingDemandsW(nodes, edges),
    [nodes, edges]
  );

  const activeNode = nodes.find((n: any) => n.id === selectedNode);
  const activeNodeComp = activeNode
    ? COMPONENT_TYPES[activeNode.type.toUpperCase()]
    : null;

  const activeEdge = edges.find((e: any) => e.id === selectedEdge);
  const activeEdgeCalc = activeEdge
    ? (pipeResults as any)[activeEdge.id]
    : null;
  const activePipeGroupId = activeEdge
    ? activeEdge.settings?.pipeGroupId ?? activeEdge.id
    : null;
  const activeEdgeDemandW = activeEdge
    ? networkSizingDemands[activeEdge.id] ??
      estimateDownstreamEmitterDemandW(activeEdge, nodes, edges)
    : 0;
  const activeSizingSuggestion = activeEdge
    ? suggestDiameterFromDemand(
        activeEdgeDemandW,
        activeEdge.settings?.material ??
          activeEdgeCalc?.material ??
          'multicouche',
        Number(
          systemSettings.sizingDeltaT ?? DEFAULT_SYSTEM_SETTINGS.sizingDeltaT
        ),
        Number(
          systemSettings.sizingMaxVelocity ??
            DEFAULT_SYSTEM_SETTINGS.sizingMaxVelocity
        ),
        Number(
          systemSettings.sizingMaxPressureLossPaM ??
            DEFAULT_SYSTEM_SETTINGS.sizingMaxPressureLossPaM
        ),
        Number(activeEdgeCalc?.flowLph ?? 0)
      )
    : null;

  const getValve3wDiagnostic = (node: any) => {
    const comp = COMPONENT_TYPES.VALVE_3W;
    const settings = node.settings || {};
    const incoming = edges
      .filter((e: any) => e.to === node.id && edgeTemps[e.id] !== undefined)
      .map((e: any, index: number) => {
        const fromNode = nodes.find((n: any) => n.id === e.from);
        return {
          edge: e,
          index,
          label: index === 0 ? 'A' : index === 1 ? 'B' : `Entrée ${index + 1}`,
          fromType: fromNode?.type ?? 'inconnu',
          temp: Number(edgeTemps[e.id]),
        };
      })
      .filter((item: any) => Number.isFinite(item.temp));

    const target = Number(settings.targetTemp ?? comp.targetTemp ?? 35);
    const temps = incoming.map((item: any) => item.temp);
    const minTemp = temps.length ? Math.min(...temps) : undefined;
    const maxTemp = temps.length ? Math.max(...temps) : undefined;
    const outputTemp = nodeTemps[node.id];
    const impossibleLow = minTemp !== undefined && target < minTemp - 0.5;
    const impossibleHigh = maxTemp !== undefined && target > maxTemp + 0.5;
    const impossible = Boolean(impossibleLow || impossibleHigh);

    let message = '';
    let requiredCorrectionKw = 0;
    if (impossibleLow && minTemp !== undefined) {
      requiredCorrectionKw = Math.max(
        0,
        (effectiveFlowRate * CP_WATER * (minTemp - target)) / 1000
      );
      message = `Consigne trop basse : la plus froide des entrées est à ${Math.round(
        minTemp
      )} °C. Une vanne 3 voies ne peut pas sortir plus froid que son retour. Il manque environ ${requiredCorrectionKw.toFixed(
        1
      )} kW de refroidissement côté émetteurs ou il faut réduire le débit.`;
    } else if (impossibleHigh && maxTemp !== undefined) {
      requiredCorrectionKw = Math.max(
        0,
        (effectiveFlowRate * CP_WATER * (target - maxTemp)) / 1000
      );
      message = `Consigne trop haute : la plus chaude des entrées est à ${Math.round(
        maxTemp
      )} °C. La vanne 3 voies ne peut pas chauffer seule. Il manque environ ${requiredCorrectionKw.toFixed(
        1
      )} kW côté générateur.`;
    }

    return {
      incoming,
      target,
      minTemp,
      maxTemp,
      outputTemp,
      impossible,
      impossibleLow,
      impossibleHigh,
      requiredCorrectionKw,
      message,
    };
  };

  const activeValve3wDiagnostic =
    activeNode?.type === 'valve_3w' ? getValve3wDiagnostic(activeNode) : null;

  const findPipeUnderPoint = (x: number, y: number, threshold = 24) => {
    let best: any = null;
    edges.forEach((edge: any) => {
      const n1 = nodes.find((n: any) => n.id === edge.from);
      const n2 = nodes.find((n: any) => n.id === edge.to);
      if (!n1 || !n2) return;
      const closest = getClosestPointOnEdge(edge, x, y, n1, n2);
      if (!best || closest.distance < best.distance) {
        best = { edge, distance: closest.distance, point: closest };
      }
    });
    return best && best.distance <= threshold ? best : null;
  };

  const getMeasureTargetPoint = (node: any) => {
    const settings = node?.settings || {};
    if (settings.attachedNodeId) {
      const target = nodes.find((n: any) => n.id === settings.attachedNodeId);
      if (target) return { x: target.x, y: target.y, type: 'node', target };
    }
    if (settings.attachedEdgeId) {
      const edge = edges.find((e: any) => e.id === settings.attachedEdgeId);
      if (edge) {
        const n1 = nodes.find((n: any) => n.id === edge.from);
        const n2 = nodes.find((n: any) => n.id === edge.to);
        if (n1 && n2) {
          const point = getClosestPointOnEdge(edge, node.x, node.y, n1, n2);
          return { x: point.x, y: point.y, type: 'edge', edge };
        }
      }
    }
    return null;
  };

  const getEdgeMeasureReading = (edgeId: string, measure: string) => {
    const edge = edges.find((e: any) => e.id === edgeId);
    if (!edge) return null;
    const pipeInfo = (pipeResults as any)[edgeId];
    if (!pipeInfo) return null;

    if (measure === 'temp') {
      const temp = (edgeTemps as any)[edgeId];
      return temp !== undefined
        ? {
            title: 'Thermomètre câble',
            value: `${Math.round(temp)} °C`,
            detail: pipeInfo.roleLabel ?? 'Tuyau',
          }
        : null;
    }
    if (measure === 'pressure') {
      const pressure = (edgePressures as any)[edgeId];
      return pressure !== undefined
        ? {
            title: 'Manomètre câble',
            value: `${pressure.toFixed(2)} bar`,
            detail: pipeInfo.roleLabel ?? 'Tuyau',
          }
        : null;
    }
    if (measure === 'flow') {
      return pipeInfo.activeForCalc
        ? {
            title: 'Débitmètre câble',
            value: `${Math.round(pipeInfo.flowLph ?? effectiveFlowRate)} L/h`,
            detail: `v ${pipeInfo.velocity.toFixed(2)} m/s`,
          }
        : null;
    }
    return null;
  };

  const getNodeMeasureReading = (targetNodeId: string, measure: string) => {
    const targetNode = nodes.find((n: any) => n.id === targetNodeId);
    if (!targetNode) return null;
    const targetComp = COMPONENT_TYPES[targetNode.type.toUpperCase()];
    const settings = targetNode.settings || {};

    if (measure === 'temp') {
      const temp = (nodeTemps as any)[targetNodeId];
      return temp !== undefined
        ? {
            title: 'Sonde température',
            value: `${Math.round(temp)} °C`,
            detail: targetComp?.name ?? 'Équipement',
          }
        : null;
    }
    if (measure === 'pressure') {
      const pressure = (nodePressures as any)[targetNodeId];
      return pressure !== undefined
        ? {
            title: 'Prise pression',
            value: `${pressure.toFixed(2)} bar`,
            detail: targetComp?.name ?? 'Équipement',
          }
        : null;
    }
    if (measure === 'flow') {
      const connectedHydraulic = edges.some(
        (e: any) =>
          (e.from === targetNodeId || e.to === targetNodeId) &&
          (pipeResults as any)[e.id]?.activeForCalc
      );
      return connectedHydraulic
        ? {
            title: 'Débit équipement',
            value: `${Math.round(effectiveFlowRate)} L/h`,
            detail: targetComp?.name ?? 'Équipement',
          }
        : null;
    }
    if (measure === 'electric') {
      const voltage = Number(settings.voltage ?? targetComp?.voltage ?? 230);
      const electricKw =
        targetNode.type === 'pac'
          ? Number(
              settings.electricPowerKw ??
                targetComp?.electricPowerKw ??
                (settings.powerKw ?? targetComp?.powerKw ?? 0) /
                  Math.max(1, settings.cop ?? targetComp?.cop ?? 3)
            )
          : targetNode.type === 'pump'
          ? Number(
              settings.electricPowerW ?? targetComp?.electricPowerW ?? 90
            ) / 1000
          : Number(
              settings.electricPowerKw ?? targetComp?.electricPowerKw ?? 0.15
            );
      const current = voltage > 0 ? (electricKw * 1000) / voltage : 0;
      if (['pump', 'pac', 'wood', 'solar'].includes(targetNode.type)) {
        return {
          title: 'Contrôle électrique',
          value: `${voltage} V - ${current.toFixed(2)} A`,
          detail: `${electricKw.toFixed(2)} kW élec`,
        };
      }
      return null;
    }
    if (measure === 'combustion') {
      if (targetNode.type !== 'wood')
        return {
          title: 'Analyse combustion',
          value: 'Non compatible',
          detail: 'Brancher sur chaudière',
        };
      const flueTemp = Number(settings.flueTemp ?? targetComp?.flueTemp ?? 120);
      const co2 = Number(settings.co2Percent ?? targetComp?.co2Percent ?? 9);
      const co = Number(settings.coPpm ?? targetComp?.coPpm ?? 30);
      const efficiency =
        Number(settings.efficiency ?? targetComp?.efficiency ?? 0.92) * 100;
      return {
        title: 'Analyse combustion',
        value: `${efficiency.toFixed(0)} % - CO₂ ${co2.toFixed(1)} %`,
        detail: `Fumées ${flueTemp.toFixed(0)} °C - CO ${co.toFixed(0)} ppm`,
      };
    }
    return null;
  };

  const getProbeReading = (node: any, measure: string) => {
    const settings = node?.settings || {};
    if (settings.attachedEdgeId)
      return getEdgeMeasureReading(settings.attachedEdgeId, measure);
    if (settings.attachedNodeId)
      return getNodeMeasureReading(settings.attachedNodeId, measure);

    const hit = findPipeUnderPoint(node.x, node.y, 26);
    if (!hit) return null;
    return getEdgeMeasureReading(hit.edge.id, measure);
  };

  return (
    <div className="flex flex-col h-screen bg-slate-50 font-sans text-slate-800">
      <header className="print-hide bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between shadow-sm z-20 shrink-0">
        <div className="flex items-center space-x-4">
          <img
            src="https://classwise-reservation.netlify.app/Logo-BTPCFA51.png"
            alt="BTP CFA"
            className="h-10 object-contain drop-shadow-sm"
          />
          <div className="border-l-2 border-slate-200 pl-4">
            <h1 className="font-bold text-lg leading-tight text-slate-800">
              Schémathèque CVC
            </h1>
            <p className="text-xs text-slate-500 font-medium">
              Thermodynamique Pro (P = Q × Cp × ΔT)
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 bg-slate-100 p-1 rounded-lg">
          <button
            onClick={() => {
              setMode('select');
              setConnectingFrom(null);
            }}
            className={`px-3 py-1.5 rounded-md flex items-center space-x-2 text-sm font-medium transition-colors ${
              mode === 'select'
                ? 'bg-white shadow-sm text-blue-600'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MousePointer2 size={16} /> <span>Sélectionner / Déplacer</span>
          </button>
          <button
            onClick={() => {
              setMode('add_edge');
              setConnectingFrom(null);
            }}
            className={`px-3 py-1.5 rounded-md flex items-center space-x-2 text-sm font-medium transition-colors ${
              mode === 'add_edge'
                ? 'bg-white shadow-sm text-blue-600'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <GitCommit size={16} /> <span>Connecter / Repiquer</span>
          </button>
        </div>

        <div className="flex items-center space-x-4">
          <button
            onClick={autoBalanceAllPipes}
            className="flex items-center space-x-2 px-3 py-2 rounded-lg text-sm font-semibold transition-colors bg-emerald-600 text-white hover:bg-emerald-700"
            title="Dimensionner automatiquement les tuyaux selon les puissances aval des émetteurs"
          >
            <SlidersHorizontal size={16} />
            <span>Équilibrer tout</span>
          </button>
          <button
            onClick={() => {
              setSelectedNode(null);
              setSelectedEdge(null);
              setShowSystemConfigPanel((v) => !v);
            }}
            className={`flex items-center space-x-2 px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
              showSystemConfigPanel
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
            title="Réglages généraux de l'installation"
          >
            <Settings2 size={16} />
            <span>Installation</span>
          </button>
          <button
            onClick={() => setShowHydraulicPanel((v) => !v)}
            className={`flex items-center space-x-2 px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
              showHydraulicPanel
                ? 'bg-slate-900 text-white hover:bg-slate-800'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
            title="Afficher ou masquer le bilan hydraulique"
          >
            <Gauge size={16} />
            <span>Bilan</span>
          </button>
          <button
            onClick={() => setIsSimulating(!isSimulating)}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
              isSimulating
                ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
            }`}
          >
            {isSimulating ? (
              <Square size={16} fill="currentColor" />
            ) : (
              <Play size={16} fill="currentColor" />
            )}
            <span>{isSimulating ? 'Arrêter Fluides' : 'Lancer Fluides'}</span>
          </button>
          <button
            onClick={printSchema}
            className="flex items-center space-x-2 px-3 py-2 rounded-lg text-sm font-semibold transition-colors bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
            title="Imprimer le schéma visible"
          >
            <Printer size={16} />
            <span>Imprimer</span>
          </button>
          <button
            onClick={saveAndShare}
            className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-colors"
          >
            <Share2 size={16} />
            <span>Sauvegarder</span>
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden relative">
        <div className="print-hide w-72 bg-white border-r border-slate-200 flex flex-col z-10 shadow-[4px_0_24px_rgba(0,0,0,0.02)] overflow-y-auto">
          {mode === 'add_edge' ? (
            <>
              <div className="p-4 sticky top-0 bg-white border-b border-slate-100 z-10 space-y-3">
                <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex justify-between items-center">
                  Tuyaux à placer
                  <span className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded text-[10px]">
                    Mode tuyau
                  </span>
                </h2>
                <div className="space-y-3">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">
                      Fonction du tuyau
                    </label>
                    <select
                      value={selectedPipeSettings.role ?? 'chauffage'}
                      onChange={(e) =>
                        setSelectedPipeSettings((prev: any) => ({
                          ...prev,
                          role: e.target.value,
                        }))
                      }
                      className="w-full border border-slate-200 rounded-lg px-2 py-1.5 text-xs bg-white"
                    >
                      {Object.entries(CIRCUIT_ROLES).map(
                        ([key, role]: [string, any]) => (
                          <option key={key} value={key}>
                            {role.short}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">
                        Longueur
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={selectedPipeSettings.lengthM ?? 5}
                        onChange={(e) =>
                          setSelectedPipeSettings((prev: any) => ({
                            ...prev,
                            lengthM: Number(e.target.value),
                          }))
                        }
                        className="w-full border border-slate-200 rounded-lg px-2 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">
                        ζ local
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        value={selectedPipeSettings.minorK ?? 0}
                        onChange={(e) =>
                          setSelectedPipeSettings((prev: any) => ({
                            ...prev,
                            minorK: Number(e.target.value),
                          }))
                        }
                        className="w-full border border-slate-200 rounded-lg px-2 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-400 leading-tight">
                    Clique un matériau / diamètre ci-dessous, puis clique les
                    composants ou un tuyau existant pour repiquer.
                  </p>
                </div>
              </div>
              <div className="p-4 space-y-4">
                {Object.entries(PIPE_MATERIALS).map(
                  ([materialKey, mat]: [string, any]) => (
                    <div key={materialKey}>
                      <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center justify-between">
                        <span>{mat.label}</span>
                        <span className="text-[10px] normal-case text-slate-400">
                          ε {mat.roughnessMm} mm
                        </span>
                      </h3>
                      <div className="grid grid-cols-1 gap-1.5">
                        {getMaterialDiameters(materialKey).map((d) => {
                          const active =
                            selectedPipeSettings.material === materialKey &&
                            Math.abs(
                              Number(selectedPipeSettings.diameterMm) - d.value
                            ) < 0.05;
                          return (
                            <button
                              key={`${materialKey}_${d.value}`}
                              onClick={() =>
                                selectPipePreset(materialKey, d.value)
                              }
                              className={`text-left px-3 py-2 rounded-lg border transition-all ${
                                active
                                  ? 'border-blue-500 bg-blue-50 shadow-sm'
                                  : 'border-slate-100 bg-white hover:border-slate-300 hover:shadow-sm'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-sm text-slate-700">
                                  {d.nominal}
                                </span>
                                <span className="text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                                  Ø int {d.value} mm
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )
                )}
              </div>
            </>
          ) : (
            <>
              <div className="p-4 sticky top-0 bg-white border-b border-slate-100 z-10 space-y-3">
                <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex justify-between items-center">
                  Composants
                  <span className="bg-slate-100 text-slate-500 px-2 py-0.5 rounded text-[10px]">
                    Catégories
                  </span>
                </h2>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    onClick={() => setActivePaletteCategory('ALL')}
                    className={`text-[10px] px-2 py-1.5 rounded-lg border font-bold ${
                      activePaletteCategory === 'ALL'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Tous
                  </button>
                  {Object.entries(COMPONENT_CATEGORIES).map(
                    ([catKey, catName]: [string, string]) => (
                      <button
                        key={catKey}
                        onClick={() => setActivePaletteCategory(catKey)}
                        className={`text-[10px] px-2 py-1.5 rounded-lg border font-bold leading-tight ${
                          activePaletteCategory === catKey
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {catName
                          .replace('Générateurs & Sources', 'Générateurs')
                          .replace('Sécurité & Traitement', 'Sécurité')
                          .replace('Mesures & Diagnostic', 'Mesures')}
                      </button>
                    )
                  )}
                </div>
              </div>
              <div className="p-4 space-y-6">
                {Object.entries(COMPONENT_CATEGORIES)
                  .filter(
                    ([catKey]) =>
                      activePaletteCategory === 'ALL' ||
                      activePaletteCategory === catKey
                  )
                  .map(([catKey, catName]: [string, string]) => (
                    <div key={catKey}>
                      <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-3">
                        {catName}
                      </h3>
                      <div className="space-y-2">
                        {Object.values(COMPONENT_TYPES)
                          .filter(
                            (c: any) => c.category === catKey && !c.invisible
                          )
                          .map((comp: any) => {
                            const Icon = comp.icon;
                            return (
                              <button
                                key={comp.id}
                                onClick={() => {
                                  setMode('add_node');
                                  setSelectedNodeType(comp.id);
                                }}
                                className={`w-full text-left px-3 py-2 rounded-lg border flex items-center space-x-3 transition-all ${
                                  mode === 'add_node' &&
                                  selectedNodeType === comp.id
                                    ? 'border-blue-500 bg-blue-50'
                                    : 'border-slate-100 bg-white hover:border-slate-300 hover:shadow-sm'
                                }`}
                              >
                                <div
                                  className={`p-1.5 rounded-md bg-slate-100 ${comp.color}`}
                                >
                                  <Icon size={18} />
                                </div>
                                <div className="flex flex-col flex-1">
                                  <span className="font-medium text-sm text-slate-700">
                                    {comp.name}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  ))}
              </div>
            </>
          )}
        </div>

        <div
          className={`print-area flex-1 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] bg-slate-100 relative overflow-hidden ${
            isPanningCanvas
              ? 'cursor-grabbing'
              : mode === 'select'
              ? 'cursor-grab'
              : 'cursor-crosshair'
          }`}
          onWheel={handleCanvasWheel}
          style={{
            backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
            backgroundSize: '20px 20px',
            backgroundPosition: `${-viewBox.x}px ${-viewBox.y}px`,
          }}
        >
          <svg
            ref={svgRef}
            className="w-full h-full absolute inset-0"
            viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
            onMouseDown={handleSVGMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onTouchStart={handleSVGMouseDown}
            onTouchMove={handleMouseMove}
            onTouchEnd={handleMouseUp}
          >
            {mode === 'add_edge' && connectingFrom && offset && (
              <path
                d={getOrthogonalPath(
                  nodes.find((n: any) => n.id === connectingFrom)?.x || 0,
                  nodes.find((n: any) => n.id === connectingFrom)?.y || 0,
                  offset.x,
                  offset.y
                )}
                fill="none"
                stroke="#94a3b8"
                strokeWidth="4"
                strokeDasharray="5,5"
              />
            )}

            {edges.map((edge: any) => {
              const n1 = nodes.find((n: any) => n.id === edge.from);
              const n2 = nodes.find((n: any) => n.id === edge.to);
              if (!n1 || !n2) return null;

              const isSelected =
                selectedEdge === edge.id ||
                Boolean(
                  activePipeGroupId &&
                    (edge.settings?.pipeGroupId ?? edge.id) ===
                      activePipeGroupId
                );
              const pipeTemp = edgeTemps[edge.id];
              const pipeInfo = (pipeResults as any)[edge.id];
              const edgeRole =
                pipeInfo?.role ??
                edge.settings?.role ??
                getDefaultEdgeRoleByTypes(n1.type, n2.type);
              const roleMeta =
                CIRCUIT_ROLES[edgeRole] ?? CIRCUIT_ROLES.chauffage;
              const isFlowing = roleMeta.hydraulic && effectiveFlowRate > 15;
              const pipeColor =
                roleMeta.thermal && pipeTemp !== undefined
                  ? getDynamicTempColor(pipeTemp)
                  : roleMeta.color;
              const routeMode = (edge.settings?.routeMode ??
                'auto') as RouteMode;
              const edgeSegments = getEdgeSegmentsFor(edge, n1, n2);
              const pathD = segmentsToPath(edgeSegments);
              const animSpeed = Math.max(
                0.2,
                800 / Math.max(1, effectiveFlowRate)
              );
              const labelPoint = getLabelPointFromSegments(edgeSegments);

              return (
                <g key={edge.id}>
                  <path
                    d={pathD}
                    fill="none"
                    stroke="rgba(59,130,246,0.001)"
                    strokeWidth="46"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    pointerEvents="stroke"
                    className="cursor-pointer"
                    onMouseDown={(e) => handleEdgeMouseDown(e, edge)}
                  />
                  {isSelected && (
                    <path
                      d={pathD}
                      fill="none"
                      stroke="#bfdbfe"
                      strokeWidth="12"
                      strokeLinejoin="round"
                      pointerEvents="none"
                    />
                  )}
                  <path
                    d={pathD}
                    fill="none"
                    stroke={pipeColor}
                    strokeWidth="6"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    pointerEvents="none"
                    className="transition-colors duration-500"
                  />
                  {isFlowing && roleMeta.hydraulic && (
                    <path
                      d={pathD}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="3"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      className="opacity-60 mix-blend-overlay pointer-events-none"
                      style={{
                        strokeDasharray: '12 8',
                        animation: `flow ${animSpeed}s linear infinite`,
                      }}
                    />
                  )}
                  {isSelected && pipeInfo && (
                    <g
                      transform={`translate(${labelPoint.x}, ${labelPoint.y})`}
                      className="pointer-events-none"
                    >
                      <rect
                        x="-88"
                        y="-34"
                        width="176"
                        height="68"
                        rx="9"
                        fill="white"
                        stroke="#cbd5e1"
                        strokeWidth="1"
                        className="drop-shadow-sm"
                      />
                      <text
                        x="0"
                        y="-20"
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="bold"
                        fill="#0f172a"
                      >
                        {roleMeta.short}
                      </text>
                      <text
                        x="0"
                        y="-6"
                        textAnchor="middle"
                        fontSize="8.5"
                        fontWeight="600"
                        fill="#475569"
                      >
                        {PIPE_MATERIALS[pipeInfo.material]?.label ??
                          pipeInfo.material}{' '}
                        - {pipeInfo.diameterLabel}
                      </text>
                      <text
                        x="0"
                        y="8"
                        textAnchor="middle"
                        fontSize="8.5"
                        fill="#64748b"
                      >
                        Long. {pipeInfo.lengthM.toFixed(1)} m - Débit{' '}
                        {Math.round(pipeInfo.flowLph ?? effectiveFlowRate)} L/h
                      </text>
                      <text
                        x="0"
                        y="22"
                        textAnchor="middle"
                        fontSize="8"
                        fill="#64748b"
                      >
                        v {pipeInfo.velocity.toFixed(2)} m/s - Δp{' '}
                        {pipeInfo.totalDpBar.toFixed(3)} bar
                      </text>
                    </g>
                  )}
                  {isSelected &&
                    Array.isArray(edge.settings?.waypoints) &&
                    edge.settings.waypoints.map((wp: any) => (
                      <g
                        key={`${edge.id}_${wp.id}`}
                        transform={`translate(${wp.x}, ${wp.y})`}
                      >
                        <circle
                          r="9"
                          fill="white"
                          stroke="#2563eb"
                          strokeWidth="2"
                          className="cursor-move drop-shadow-sm"
                          onMouseDown={(event) => {
                            event.stopPropagation();
                            const pos = getMousePos(event);
                            setSelectedEdge(edge.id);
                            setSelectedNode(null);
                            setDraggingWaypoint({
                              edgeId: edge.id,
                              waypointId: wp.id,
                              offsetX: pos.x - wp.x,
                              offsetY: pos.y - wp.y,
                            });
                          }}
                        />
                        <circle r="3" fill="#2563eb" pointerEvents="none" />
                      </g>
                    ))}
                </g>
              );
            })}

            {nodes
              .filter(
                (n: any) =>
                  isMeasureComponentType(n.type) &&
                  (n.settings?.attachedEdgeId || n.settings?.attachedNodeId)
              )
              .map((measureNode: any) => {
                const targetPoint = getMeasureTargetPoint(measureNode);
                if (!targetPoint) return null;
                return (
                  <g
                    key={`${measureNode.id}_cable`}
                    className="pointer-events-none"
                  >
                    <path
                      d={`M ${measureNode.x} ${measureNode.y} L ${targetPoint.x} ${targetPoint.y}`}
                      fill="none"
                      stroke="#334155"
                      strokeWidth="2"
                      strokeDasharray="5 4"
                      opacity="0.75"
                    />
                    <circle
                      cx={targetPoint.x}
                      cy={targetPoint.y}
                      r="4"
                      fill="#334155"
                      opacity="0.9"
                    />
                  </g>
                );
              })}
            {nodes.map((node: any) => {
              const comp = COMPONENT_TYPES[node.type.toUpperCase()];
              if (!comp) return null;
              const Icon = comp.icon;
              const isSelected = selectedNode === node.id;
              const isValve = isClosableComponent(node.type);
              const isClosed = isValve && node.state === 'closed';

              const currentTemp = nodeTemps[node.id];
              const currentPress = nodePressures[node.id];
              const nodeHasWater = waterNodes.has(node.id);
              const probeReading = comp.measure
                ? getProbeReading(node, comp.measure)
                : null;

              if (node.type === 'joint') {
                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    onMouseDown={(e) => handleNodeMouseDown(e, node)}
                    className="cursor-move"
                  >
                    <circle r="20" fill="transparent" />
                    {isSelected && (
                      <circle
                        r="5"
                        fill="white"
                        stroke="#3b82f6"
                        strokeWidth="2"
                        className="drop-shadow-sm transition-colors"
                      />
                    )}
                  </g>
                );
              }

              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x}, ${node.y})`}
                  onMouseDown={(e) => handleNodeMouseDown(e, node)}
                  className={`cursor-pointer ${
                    isValve ? 'hover:brightness-95' : ''
                  }`}
                >
                  {isSelected && <circle r="28" fill="#eff6ff" />}
                  <circle
                    r="24"
                    fill="white"
                    stroke={
                      isSelected ? '#3b82f6' : isClosed ? '#ef4444' : '#e2e8f0'
                    }
                    strokeWidth={isSelected ? '3' : '2'}
                    className="drop-shadow-sm transition-colors"
                  />

                  <foreignObject
                    x="-12"
                    y="-12"
                    width="24"
                    height="24"
                    className="pointer-events-none"
                  >
                    <div
                      className={`w-full h-full flex items-center justify-center ${
                        isClosed ? 'text-red-500' : comp.color
                      }`}
                    >
                      <Icon size={18} />
                    </div>
                  </foreignObject>

                  {nodeHasWater && !isClosed && currentTemp !== undefined && (
                    <g
                      transform="translate(18, -18)"
                      className="pointer-events-none"
                    >
                      <rect
                        x="-14"
                        y="-8"
                        width="28"
                        height="16"
                        rx="4"
                        fill={getDynamicTempColor(currentTemp)}
                        className="drop-shadow-sm transition-colors duration-500"
                      />
                      <text
                        x="0"
                        y="3"
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="bold"
                        fill="white"
                      >
                        {Math.round(currentTemp)}°
                      </text>
                    </g>
                  )}

                  {nodeHasWater && !isClosed && currentPress !== undefined && (
                    <g
                      transform="translate(18, 10)"
                      className="pointer-events-none"
                    >
                      <rect
                        x="-14"
                        y="-8"
                        width="28"
                        height="16"
                        rx="4"
                        fill="#f8fafc"
                        stroke="#cbd5e1"
                        strokeWidth="1"
                        className="drop-shadow-sm"
                      />
                      <text
                        x="0"
                        y="3"
                        textAnchor="middle"
                        fontSize="8"
                        fontWeight="bold"
                        fill="#475569"
                      >
                        {currentPress.toFixed(1)}b
                      </text>
                    </g>
                  )}

                  {probeReading && (
                    <g
                      transform="translate(0, -48)"
                      className="pointer-events-none"
                    >
                      <rect
                        x="-44"
                        y="-17"
                        width="88"
                        height="34"
                        rx="8"
                        fill="white"
                        stroke="#cbd5e1"
                        strokeWidth="1"
                        className="drop-shadow-sm"
                      />
                      <text
                        x="0"
                        y="-5"
                        textAnchor="middle"
                        fontSize="8"
                        fontWeight="700"
                        fill="#475569"
                      >
                        {probeReading.title}
                      </text>
                      <text
                        x="0"
                        y="8"
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="800"
                        fill="#0f172a"
                      >
                        {probeReading.value}
                      </text>
                    </g>
                  )}

                  <text
                    y="36"
                    textAnchor="middle"
                    className="text-[10px] font-semibold fill-slate-500 select-none pointer-events-none"
                  >
                    {node.settings?.label || comp.name}
                  </text>
                </g>
              );
            })}
          </svg>

          <div className="print-hide absolute right-4 bottom-4 z-30 bg-white/95 border border-slate-200 rounded-2xl shadow-lg p-2 flex items-center gap-2">
            <button
              onClick={() => zoomCanvasAt(null, null, 0.82)}
              className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center"
              title="Zoomer"
            >
              <ZoomIn size={18} />
            </button>
            <button
              onClick={() => zoomCanvasAt(null, null, 1.22)}
              className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center"
              title="Dézoomer"
            >
              <ZoomOut size={18} />
            </button>
            <button
              onClick={fitViewToSchema}
              className="h-9 px-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold flex items-center gap-1"
              title="Ajuster le schéma à l'écran"
            >
              <Maximize2 size={15} /> Ajuster
            </button>
          </div>

          {showHydraulicPanel && (
            <div className="absolute top-4 left-4 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-2xl shadow-lg p-3 w-72 z-10">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Bilan hydraulique
                </span>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                    effectiveFlowRate > 20
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-red-50 text-red-600'
                  }`}
                >
                  {effectiveFlowRate > 20
                    ? 'Circuit actif'
                    : 'Débit nul / boucle ouverte'}
                </span>
                <button
                  onClick={() => setShowHydraulicPanel(false)}
                  className="ml-2 text-slate-400 hover:text-slate-700"
                  title="Masquer le bilan hydraulique"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-slate-400">Débit calculé</div>
                  <div className="font-bold text-blue-600">
                    {Math.round(effectiveFlowRate)} L/h
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-slate-400">Pompe dispo.</div>
                  <div className="font-bold text-emerald-600">
                    {pumpAvailablePressure.toFixed(2)} bar
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-slate-400">Pertes tuyaux</div>
                  <div className="font-bold text-orange-600">
                    {totalPipePressureDrop.toFixed(3)} bar
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2">
                  <div className="text-slate-400">Pertes organes</div>
                  <div className="font-bold text-red-600">
                    {totalComponentPressureDrop.toFixed(3)} bar
                  </div>
                </div>
              </div>
              <div className="mt-2 text-[10px] text-slate-400 leading-tight">
                Les pertes linéaires sont calculées avec Darcy-Weisbach :
                diamètre, longueur, rugosité, vitesse et Reynolds.
              </div>
            </div>
          )}

          {mode === 'measure_cable' && measurementCableFrom && (
            <div className="print-hide absolute bottom-6 left-1/2 transform -translate-x-1/2 bg-slate-900 text-white px-4 py-2 rounded-full shadow-lg flex items-center space-x-3 z-20">
              <span className="text-sm font-semibold">
                Clique sur un tuyau ou un équipement pour brancher le câble de
                mesure
              </span>
              <button
                onClick={() => {
                  setMode('select');
                  setMeasurementCableFrom(null);
                }}
                className="text-xs bg-white/10 hover:bg-white/20 px-2 py-1 rounded-full"
              >
                Annuler
              </button>
            </div>
          )}

          {selectedEdge && (
            <div className="print-hide absolute bottom-6 left-1/2 transform -translate-x-1/2 bg-white px-4 py-2 rounded-full shadow-lg border border-slate-200 flex items-center space-x-4 animate-in fade-in slide-in-from-bottom-4">
              <span className="text-sm font-medium text-slate-600 flex items-center">
                <Move size={14} className="mr-2" /> Tuyau sélectionné
              </span>
              <button
                onClick={deleteSelection}
                className="text-xs bg-red-50 text-red-600 hover:bg-red-600 hover:text-white px-3 py-1.5 rounded-full font-bold transition-colors"
              >
                Supprimer
              </button>
            </div>
          )}
        </div>

        {showSystemConfigPanel && (
          <div className="print-hide w-80 bg-white border-l border-slate-200 flex flex-col z-20 shadow-[(-4px)_0_24px_rgba(0,0,0,0.05)] overflow-y-auto animate-in slide-in-from-right-8 absolute right-0 top-0 bottom-0">
            <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50 sticky top-0">
              <h2 className="text-sm font-bold text-slate-700 flex items-center">
                <Settings2 size={16} className="mr-2" /> Paramètres installation
              </h2>
              <button
                onClick={() => setShowSystemConfigPanel(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-6">
              <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 text-xs text-blue-800 leading-tight">
                Ces valeurs servent de base au schéma. Pour les retours, le plus
                important est la boucle départ vers émetteur vers retour. La
                simulation d'ambiance est optionnelle : elle sert seulement à
                montrer que la pièce chauffe dans le temps.
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Météo et loi d'eau
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase">
                      T° extérieure
                    </label>
                    <NumericInput
                      value={Number(systemSettings.outdoorTemp)}
                      step={0.5}
                      onCommit={(value) =>
                        updateSystemSetting('outdoorTemp', value)
                      }
                      className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase">
                      T° intérieure mesurée (loi d'eau)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={systemSettings.indoorTemp}
                      onChange={(e) =>
                        updateSystemSetting(
                          'indoorTemp',
                          Number(e.target.value)
                        )
                      }
                      className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase">
                      Consigne confort (loi d'eau)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={systemSettings.indoorSetpoint}
                      onChange={(e) =>
                        updateSystemSetting(
                          'indoorSetpoint',
                          Number(e.target.value)
                        )
                      }
                      className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase">
                      T° ambiante de départ
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={systemSettings.defaultEmitterRoomTemp}
                      onChange={(e) => {
                        updateSystemSetting(
                          'defaultEmitterRoomTemp',
                          Number(e.target.value)
                        );
                        setRoomStates({});
                      }}
                      className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase">
                      Déperdition local défaut
                    </label>
                    <input
                      type="number"
                      step="10"
                      value={systemSettings.defaultHeatLossWK}
                      onChange={(e) =>
                        updateSystemSetting(
                          'defaultHeatLossWK',
                          Number(e.target.value)
                        )
                      }
                      className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase">
                      Inertie local défaut
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={systemSettings.defaultThermalCapacityKWhK}
                      onChange={(e) =>
                        updateSystemSetting(
                          'defaultThermalCapacityKWhK',
                          Number(e.target.value)
                        )
                      }
                      className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase">
                      Vitesse simu
                    </label>
                    <input
                      type="number"
                      step="10"
                      value={systemSettings.simulationSpeed}
                      onChange={(e) =>
                        updateSystemSetting(
                          'simulationSpeed',
                          Number(e.target.value)
                        )
                      }
                      className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                    />
                  </div>
                </div>
                <p className="text-[10px] text-slate-400 mt-2 leading-tight">
                  Pour le calcul hydraulique, le radiateur fait d’abord chuter
                  l’eau avec P = Q x 1,163 x ΔT. La simulation du local est
                  optionnelle : elle sert seulement à montrer l’évolution de la
                  pièce dans le temps.
                </p>
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Réseau eau / remplissage
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase">
                      T° eau froide
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={systemSettings.coldWaterTemp}
                      onChange={(e) =>
                        updateSystemSetting(
                          'coldWaterTemp',
                          Number(e.target.value)
                        )
                      }
                      className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase">
                      Pression réseau
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={systemSettings.fillPressureBar}
                      onChange={(e) =>
                        updateSystemSetting(
                          'fillPressureBar',
                          Number(e.target.value)
                        )
                      }
                      className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase">
                      Pression statique chauffage
                    </label>
                    <NumericInput
                      value={Number(
                        systemSettings.heatingStaticPressureBar ??
                          DEFAULT_SYSTEM_SETTINGS.heatingStaticPressureBar
                      )}
                      step={0.1}
                      min={0}
                      onCommit={(value) =>
                        updateSystemSetting('heatingStaticPressureBar', value)
                      }
                      className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                    />
                    <p className="text-[10px] text-slate-400 mt-1 leading-tight">
                      Valeur manomètre sur boucle chauffage fermée.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3 bg-emerald-50 border border-emerald-100 rounded-xl p-4">
                <h3 className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
                  Dimensionnement tuyaux
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase">
                      Delta T calcul
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={
                        systemSettings.sizingDeltaT ??
                        DEFAULT_SYSTEM_SETTINGS.sizingDeltaT
                      }
                      onChange={(e) =>
                        updateSystemSetting(
                          'sizingDeltaT',
                          Number(e.target.value)
                        )
                      }
                      className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase">
                      Vitesse max
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={
                        systemSettings.sizingMaxVelocity ??
                        DEFAULT_SYSTEM_SETTINGS.sizingMaxVelocity
                      }
                      onChange={(e) =>
                        updateSystemSetting(
                          'sizingMaxVelocity',
                          Number(e.target.value)
                        )
                      }
                      className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">
                      Perte linéaire max Pa/m
                    </label>
                    <input
                      type="number"
                      step="10"
                      value={
                        systemSettings.sizingMaxPressureLossPaM ??
                        DEFAULT_SYSTEM_SETTINGS.sizingMaxPressureLossPaM
                      }
                      onChange={(e) =>
                        updateSystemSetting(
                          'sizingMaxPressureLossPaM',
                          Number(e.target.value)
                        )
                      }
                      className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                    />
                  </div>
                </div>
                <p className="text-[10px] text-emerald-700 leading-tight">
                  Aide type abaque : débit = P / (1,163 x Delta T), puis choix
                  du plus petit diamètre respectant vitesse et pertes linéaires.
                  Le bouton Équilibrer tout applique ce raisonnement à chaque
                  tronçon : les collecteurs gardent un calibre plus important,
                  puis les branches diminuent en se rapprochant des émetteurs.
                </p>
                {autoBalanceSummary && (
                  <div className="text-[11px] font-semibold text-emerald-800 bg-white border border-emerald-200 rounded-lg p-2">
                    {autoBalanceSummary}
                  </div>
                )}
              </div>

              <div className="space-y-3 bg-orange-50 border border-orange-100 rounded-xl p-4">
                <h3 className="text-xs font-bold text-orange-800 uppercase tracking-wider">
                  Loi d'eau par défaut
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase">
                      Pente
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={systemSettings.heatingCurveSlope}
                      onChange={(e) =>
                        updateSystemSetting(
                          'heatingCurveSlope',
                          Number(e.target.value)
                        )
                      }
                      className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase">
                      Parallèle
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={systemSettings.heatingCurveOffset}
                      onChange={(e) =>
                        updateSystemSetting(
                          'heatingCurveOffset',
                          Number(e.target.value)
                        )
                      }
                      className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase">
                      Influence ambiance
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={systemSettings.indoorInfluence}
                      onChange={(e) =>
                        updateSystemSetting(
                          'indoorInfluence',
                          Number(e.target.value)
                        )
                      }
                      className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase">
                      Départ mini
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={systemSettings.minFlowTemp}
                      onChange={(e) =>
                        updateSystemSetting(
                          'minFlowTemp',
                          Number(e.target.value)
                        )
                      }
                      className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase">
                      Départ maxi
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={systemSettings.maxFlowTemp}
                      onChange={(e) =>
                        updateSystemSetting(
                          'maxFlowTemp',
                          Number(e.target.value)
                        )
                      }
                      className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                    />
                  </div>
                </div>
                <div className="bg-white border border-orange-100 rounded-lg p-3 text-xs text-orange-800 leading-tight">
                  Une chaudière en loi d'eau utilise ces valeurs générales. Tu
                  peux toujours ajuster la pente ou les limites dans un
                  générateur si tu veux faire un cas particulier.
                </div>
              </div>

              <button
                onClick={() => {
                  setSystemSettings({ ...DEFAULT_SYSTEM_SETTINGS });
                  setRoomStates({});
                }}
                className="w-full text-xs bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 py-2 rounded-lg font-bold transition-colors shadow-sm"
              >
                Réinitialiser les paramètres généraux
              </button>
            </div>
          </div>
        )}

        {!showSystemConfigPanel && activeEdge && activeEdgeCalc && (
          <div className="print-hide w-80 bg-white border-l border-slate-200 flex flex-col z-20 shadow-[(-4px)_0_24px_rgba(0,0,0,0.05)] overflow-y-auto animate-in slide-in-from-right-8 absolute right-0 top-0 bottom-0">
            <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50 sticky top-0">
              <h2 className="text-sm font-bold text-slate-700 flex items-center">
                <GitCommit size={16} className="mr-2" /> Configuration tuyau
              </h2>
              <button
                onClick={() => setSelectedEdge(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-5">
              <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 text-xs text-blue-800 leading-tight">
                Les pertes linéaires utilisent Darcy-Weisbach. En mode Connecter
                / Repiquer, tu peux cliquer directement sur un tuyau existant
                pour créer un piquage en T ou raccorder un bypass.
              </div>

              <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-3 text-xs text-emerald-800 space-y-2">
                <div className="font-bold uppercase tracking-wider">
                  Suggestion calibre type abaque
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-white rounded p-2">
                    <div className="text-slate-400">Puissance aval</div>
                    <div className="font-bold">
                      {(activeEdgeDemandW / 1000).toFixed(2)} kW
                    </div>
                  </div>
                  <div className="bg-white rounded p-2">
                    <div className="text-slate-400">
                      Débit de dimensionnement
                    </div>
                    <div className="font-bold">
                      {Math.round(activeSizingSuggestion?.designFlowLph ?? 0)}{' '}
                      L/h
                    </div>
                  </div>
                  <div className="bg-white rounded p-2">
                    <div className="text-slate-400">Débit simulé actuel</div>
                    <div className="font-bold">
                      {Math.round(
                        activeSizingSuggestion?.realFlowLph ??
                          activeEdgeCalc?.flowLph ??
                          0
                      )}{' '}
                      L/h
                    </div>
                  </div>
                  <div className="bg-white rounded p-2">
                    <div className="text-slate-400">Base du calibre</div>
                    <div className="font-bold">Émetteurs</div>
                  </div>
                  <div className="bg-white rounded p-2 col-span-2">
                    <div className="text-slate-400">Calibre proposé</div>
                    <div className="font-bold">
                      {activeSizingSuggestion?.option?.label ??
                        'Aucune demande détectée'}
                    </div>
                  </div>
                  <div className="bg-white rounded p-2">
                    <div className="text-slate-400">Vitesse prévue</div>
                    <div className="font-bold">
                      {activeSizingSuggestion?.info?.velocity?.toFixed(2) ??
                        '-'}{' '}
                      m/s
                    </div>
                  </div>
                  <div className="bg-white rounded p-2">
                    <div className="text-slate-400">Pertes linéaires</div>
                    <div className="font-bold">
                      {Math.round(activeSizingSuggestion?.info?.paPerM ?? 0)}{' '}
                      Pa/m
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!activeSizingSuggestion || activeEdgeDemandW <= 0}
                  onClick={() =>
                    activeSizingSuggestion &&
                    updateEdgeSettings(activeEdge.id, {
                      material:
                        activeEdge.settings?.material ??
                        activeEdgeCalc.material ??
                        'multicouche',
                      diameterMm: activeSizingSuggestion.option.value,
                      roughnessMm:
                        PIPE_MATERIALS[
                          activeEdge.settings?.material ??
                            activeEdgeCalc.material ??
                            'multicouche'
                        ]?.roughnessMm ?? activeEdgeCalc.roughnessMm,
                    })
                  }
                  className="w-full text-xs bg-emerald-600 disabled:bg-slate-200 disabled:text-slate-400 text-white hover:bg-emerald-700 py-2 rounded-lg font-bold transition-colors"
                >
                  Appliquer le calibre conseillé
                </button>
                <p className="text-[10px] text-emerald-700 leading-tight">
                  Le calibre conseillé est choisi avec le débit de
                  dimensionnement issu des émetteurs : Q = P / (1,163 x DeltaT).
                  Le débit simulé actuel sert seulement à diagnostiquer
                  l'équilibrage, pas à choisir le diamètre.
                </p>
                {activeSizingSuggestion?.balanceStatus === 'over_flow' && (
                  <p className="text-[10px] bg-amber-50 border border-amber-200 text-amber-800 rounded-lg p-2 leading-tight">
                    Surdébit détecté : le débit simulé est beaucoup plus élevé
                    que le besoin calculé des émetteurs. Il faut plutôt régler
                    le circulateur, la vanne d'équilibrage ou les branches, pas
                    grossir automatiquement le tuyau.
                  </p>
                )}
                {activeSizingSuggestion?.balanceStatus === 'under_flow' && (
                  <p className="text-[10px] bg-red-50 border border-red-200 text-red-700 rounded-lg p-2 leading-tight">
                    Sous-débit détecté : le débit simulé est inférieur au besoin
                    calculé. Vérifie le circulateur, les pertes de charge, les
                    vannes ou le diamètre actuel.
                  </p>
                )}
                {activeSizingSuggestion &&
                  !activeSizingSuggestion.hasAcceptableOption && (
                    <p className="text-[10px] bg-red-50 border border-red-200 text-red-700 rounded-lg p-2 leading-tight">
                      Aucun calibre de cette famille ne respecte totalement les
                      limites de vitesse et de pertes linéaires. Le logiciel
                      propose le plus grand calibre disponible : il faut changer
                      de matériau, réduire le débit ou assouplir les critères.
                    </p>
                  )}
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block">
                  Fonction du tuyau / réseau
                </label>
                <select
                  value={
                    activeEdge.settings?.role ??
                    activeEdgeCalc.role ??
                    'chauffage'
                  }
                  onChange={(e) =>
                    updateEdgeSetting(activeEdge.id, 'role', e.target.value)
                  }
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white"
                >
                  {Object.entries(CIRCUIT_ROLES).map(
                    ([key, role]: [string, any]) => (
                      <option key={key} value={key}>
                        {role.label}
                      </option>
                    )
                  )}
                </select>
                <p className="text-[10px] text-slate-400 mt-1 leading-tight">
                  {
                    (
                      CIRCUIT_ROLES[
                        activeEdge.settings?.role ??
                          activeEdgeCalc.role ??
                          'chauffage'
                      ] ?? CIRCUIT_ROLES.chauffage
                    ).description
                  }
                </p>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block">
                  Chemin du tuyau
                </label>
                <select
                  value={activeEdge.settings?.routeMode ?? 'auto'}
                  onChange={(e) =>
                    updateEdgeSetting(
                      activeEdge.id,
                      'routeMode',
                      e.target.value
                    )
                  }
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white"
                >
                  <option value="auto">Automatique intelligent</option>
                  <option value="horizontalFirst">
                    Horizontal puis vertical - 2 segments
                  </option>
                  <option value="verticalFirst">
                    Vertical puis horizontal - 2 segments
                  </option>
                  <option value="threeSegmentH">
                    Ancien mode centré horizontal - 3 segments
                  </option>
                  <option value="threeSegmentV">
                    Ancien mode centré vertical - 3 segments
                  </option>
                </select>
                <p className="text-[10px] text-slate-400 mt-1 leading-tight">
                  Par défaut le routage évite les composants et privilégie le
                  chemin le plus lisible. Tu peux forcer le sens ou créer un
                  point de passage en tirant sur un tuyau.
                </p>
                {Array.isArray(activeEdge.settings?.waypoints) &&
                  activeEdge.settings.waypoints.length > 0 && (
                    <button
                      onClick={() =>
                        updateEdgeSetting(activeEdge.id, 'waypoints', [])
                      }
                      className="mt-2 w-full text-xs bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 py-2 rounded-lg font-bold transition-colors"
                    >
                      Supprimer les points de passage du tuyau
                    </button>
                  )}
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block">
                  Diamètre selon le matériau
                </label>
                <select
                  value={
                    activeEdge.settings?.diameterMm ??
                    activeEdgeCalc.diameterMm ??
                    getDefaultDiameterForMaterial(
                      activeEdge.settings?.material ??
                        activeEdgeCalc.material ??
                        'multicouche'
                    )
                  }
                  onChange={(e) =>
                    updateEdgeSetting(
                      activeEdge.id,
                      'diameterMm',
                      Number(e.target.value)
                    )
                  }
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white"
                >
                  {getMaterialDiameters(
                    activeEdge.settings?.material ??
                      activeEdgeCalc.material ??
                      'multicouche'
                  ).map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-400 mt-1 leading-tight">
                  Le calcul utilise le diamètre intérieur réel :{' '}
                  {activeEdgeCalc.diameterMm.toFixed(1)} mm. La désignation
                  change selon le matériau choisi.
                </p>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span>Longueur réelle</span>
                  <span className="bg-slate-100 px-2 py-0.5 rounded text-slate-700">
                    {activeEdge.settings?.lengthM ?? 5} m
                  </span>
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={activeEdge.settings?.lengthM ?? 5}
                  onChange={(e) =>
                    updateEdgeSetting(
                      activeEdge.id,
                      'lengthM',
                      Number(e.target.value)
                    )
                  }
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block">
                  Matériau
                </label>
                <select
                  value={activeEdge.settings?.material ?? 'multicouche'}
                  onChange={(e) =>
                    updateEdgeSetting(activeEdge.id, 'material', e.target.value)
                  }
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white"
                >
                  {Object.entries(PIPE_MATERIALS).map(
                    ([key, mat]: [string, any]) => (
                      <option key={key} value={key}>
                        {mat.label} - ε {mat.roughnessMm} mm
                      </option>
                    )
                  )}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span>Rugosité personnalisée</span>
                  <span className="bg-slate-100 px-2 py-0.5 rounded text-slate-700">
                    {activeEdge.settings?.roughnessMm ??
                      PIPE_MATERIALS[
                        activeEdge.settings?.material ?? 'multicouche'
                      ].roughnessMm}{' '}
                    mm
                  </span>
                </label>
                <input
                  type="number"
                  min="0.001"
                  step="0.001"
                  value={
                    activeEdge.settings?.roughnessMm ??
                    PIPE_MATERIALS[
                      activeEdge.settings?.material ?? 'multicouche'
                    ].roughnessMm
                  }
                  onChange={(e) =>
                    updateEdgeSetting(
                      activeEdge.id,
                      'roughnessMm',
                      Number(e.target.value)
                    )
                  }
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span>Coefficient singulier ζ</span>
                  <span className="bg-slate-100 px-2 py-0.5 rounded text-slate-700">
                    {activeEdge.settings?.minorK ?? 0}
                  </span>
                </label>
                <input
                  type="range"
                  min="0"
                  max="20"
                  step="0.1"
                  value={activeEdge.settings?.minorK ?? 0}
                  onChange={(e) =>
                    updateEdgeSetting(
                      activeEdge.id,
                      'minorK',
                      Number(e.target.value)
                    )
                  }
                  className="w-full accent-blue-600"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Exemples : coude 90° ≈ 0,5 à 1,5 ; té ou organe local ≈ 1 à 3.
                </p>
              </div>

              <div className="bg-slate-100 p-3 rounded-lg border border-slate-200 space-y-2">
                <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                  Résultats du tuyau
                </h4>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-white rounded p-2 col-span-2">
                    <div className="text-slate-400">Désignation</div>
                    <div className="font-bold">
                      {activeEdgeCalc.diameterLabel}
                    </div>
                  </div>
                  <div className="bg-white rounded p-2">
                    <div className="text-slate-400">Vitesse</div>
                    <div className="font-bold">
                      {activeEdgeCalc.velocity.toFixed(2)} m/s
                    </div>
                  </div>
                  <div className="bg-white rounded p-2">
                    <div className="text-slate-400">Reynolds</div>
                    <div className="font-bold">
                      {Math.round(activeEdgeCalc.reynolds)}
                    </div>
                  </div>
                  <div className="bg-white rounded p-2">
                    <div className="text-slate-400">Régime</div>
                    <div className="font-bold capitalize">
                      {activeEdgeCalc.regime}
                    </div>
                  </div>
                  <div className="bg-white rounded p-2">
                    <div className="text-slate-400">λ</div>
                    <div className="font-bold">
                      {activeEdgeCalc.frictionFactor.toFixed(4)}
                    </div>
                  </div>
                  <div className="bg-white rounded p-2">
                    <div className="text-slate-400">Δp linéaire</div>
                    <div className="font-bold text-orange-600">
                      {activeEdgeCalc.linearDpBar.toFixed(4)} bar
                    </div>
                  </div>
                  <div className="bg-white rounded p-2">
                    <div className="text-slate-400">Δp singulière</div>
                    <div className="font-bold text-red-600">
                      {activeEdgeCalc.singularDpBar.toFixed(4)} bar
                    </div>
                  </div>
                  <div className="bg-white rounded p-2 col-span-2">
                    <div className="text-slate-400">Δp totale</div>
                    <div className="font-bold text-blue-700">
                      {activeEdgeCalc.totalDpBar.toFixed(4)} bar -{' '}
                      {activeEdgeCalc.totalDpMCE.toFixed(2)} mCE
                    </div>
                  </div>
                </div>
                {activeEdgeCalc.velocity > 1.5 && (
                  <p className="text-[10px] text-red-600 font-bold flex items-center">
                    <AlertCircle size={12} className="mr-1" /> Vitesse élevée :
                    diamètre probablement trop faible.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-auto p-5 border-t border-slate-100 bg-slate-50">
              <button
                onClick={deleteSelection}
                className="w-full text-xs bg-white border border-red-200 text-red-600 hover:bg-red-50 py-2 rounded-lg font-bold transition-colors shadow-sm flex justify-center items-center"
              >
                Supprimer le tuyau
              </button>
            </div>
          </div>
        )}

        {!showSystemConfigPanel &&
          activeNode &&
          activeNodeComp &&
          activeNodeComp.id !== 'joint' && (
            <div className="print-hide w-80 bg-white border-l border-slate-200 flex flex-col z-20 shadow-[(-4px)_0_24px_rgba(0,0,0,0.05)] overflow-y-auto animate-in slide-in-from-right-8 absolute right-0 top-0 bottom-0">
              <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50 sticky top-0">
                <h2 className="text-sm font-bold text-slate-700 flex items-center">
                  <Settings2 size={16} className="mr-2" /> Configuration CVC
                </h2>
                <button
                  onClick={() => setSelectedNode(null)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-5 space-y-6">
                <div className="flex items-center space-x-3 pb-4 border-b border-slate-100">
                  <div
                    className={`p-2 rounded-lg bg-slate-100 ${activeNodeComp.color}`}
                  >
                    {React.createElement(activeNodeComp.icon, { size: 24 })}
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 leading-tight">
                      {activeNodeComp.name}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {COMPONENT_CATEGORIES[activeNodeComp.category]}
                    </p>
                  </div>
                </div>

                {activeNodeComp.description && (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-600 leading-tight">
                    {activeNodeComp.description}
                  </div>
                )}

                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block">
                    Nom affiché sur le schéma
                  </label>
                  <input
                    type="text"
                    value={activeNode.settings?.label ?? ''}
                    placeholder={activeNodeComp.name}
                    onChange={(e) =>
                      updateNodeSetting(activeNode.id, 'label', e.target.value)
                    }
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                  />
                </div>

                <div className="bg-slate-100 p-3 rounded-lg border border-slate-200 space-y-2">
                  <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                    Valeurs visibles / mesures
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-white rounded p-2">
                      <div className="text-slate-400">Température</div>
                      <div className="font-bold">
                        {nodeTemps[activeNode.id] !== undefined
                          ? `${Math.round(nodeTemps[activeNode.id])} °C`
                          : '-'}
                      </div>
                    </div>
                    <div className="bg-white rounded p-2">
                      <div className="text-slate-400">Pression</div>
                      <div className="font-bold">
                        {nodePressures[activeNode.id] !== undefined
                          ? `${nodePressures[activeNode.id].toFixed(2)} bar`
                          : '-'}
                      </div>
                    </div>
                    <div className="bg-white rounded p-2">
                      <div className="text-slate-400">
                        {activeNodeComp.category === 'EMITTERS'
                          ? 'Débit branche'
                          : 'Débit réseau'}
                      </div>
                      <div className="font-bold">
                        {Math.round(
                          (nodeFlowRates as any)[activeNode.id] ??
                            effectiveFlowRate
                        )}{' '}
                        L/h
                      </div>
                    </div>
                    <div className="bg-white rounded p-2">
                      <div className="text-slate-400">Puissance</div>
                      <div className="font-bold">
                        {nodeThermalPowers[activeNode.id] !== undefined
                          ? `${nodeThermalPowers[activeNode.id].toFixed(2)} kW`
                          : '-'}
                      </div>
                    </div>
                  </div>
                  {activeNodeComp.measure && (
                    <div className="space-y-2">
                      <p className="text-[10px] text-slate-500 leading-tight">
                        Outil mobile : il peut lire le tuyau placé dessous, ou
                        être raccordé avec un câble à un tuyau ou à un
                        équipement. Le câble ne modifie pas le réseau
                        hydraulique.
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => {
                            setMeasurementCableFrom(activeNode.id);
                            setMode('measure_cable');
                            setConnectingFrom(null);
                          }}
                          className={`text-xs px-3 py-2 rounded-lg font-bold border ${
                            mode === 'measure_cable' &&
                            measurementCableFrom === activeNode.id
                              ? 'bg-slate-800 text-white border-slate-800'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          Brancher câble
                        </button>
                        <button
                          onClick={() =>
                            updateNodeSettings(activeNode.id, {
                              attachedEdgeId: null,
                              attachedNodeId: null,
                            })
                          }
                          className="text-xs px-3 py-2 rounded-lg font-bold border bg-white text-red-600 border-red-200 hover:bg-red-50"
                        >
                          Débrancher
                        </button>
                      </div>
                      <p className="text-[10px] text-slate-400 leading-tight">
                        {activeNode.settings?.attachedNodeId
                          ? `Câble branché sur équipement : ${
                              COMPONENT_TYPES[
                                nodes
                                  .find(
                                    (n: any) =>
                                      n.id ===
                                      activeNode.settings?.attachedNodeId
                                  )
                                  ?.type?.toUpperCase()
                              ]?.name ?? 'équipement'
                            }`
                          : activeNode.settings?.attachedEdgeId
                          ? 'Câble branché sur un tuyau.'
                          : 'Aucun câble branché.'}
                      </p>
                    </div>
                  )}
                </div>

                {activeNodeComp.category === 'GENERATORS' &&
                  activeNode.type !== 'source' && (
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block">
                        Type de générateur
                      </label>
                      <select
                        value={
                          activeNode.settings?.generatorType ??
                          (activeNode.type === 'pac'
                            ? 'pac_air_eau'
                            : activeNode.type === 'solar'
                            ? 'solaire'
                            : activeNode.type === 'wood'
                            ? 'chaudiere_bois'
                            : 'chaudiere_gaz_condensation')
                        }
                        onChange={(e) => {
                          const preset = GENERATOR_PRESETS[e.target.value];
                          updateNodeSettings(activeNode.id, {
                            generatorType: e.target.value,
                            ...preset,
                          });
                        }}
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white"
                      >
                        {Object.entries(GENERATOR_PRESETS).map(
                          ([key, preset]: [string, any]) => (
                            <option key={key} value={key}>
                              {preset.label}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                  )}

                {activeNode.type === 'wood' && (
                  <div className="bg-orange-50 border border-orange-100 rounded-xl p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-xs font-bold text-orange-800 uppercase tracking-wider">
                          Loi d'eau chaudière
                        </h4>
                        <p className="text-[10px] text-orange-700/80 leading-tight">
                          Départ calculé avec température extérieure, consigne
                          intérieure et correction d'ambiance.
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          updateNodeSetting(
                            activeNode.id,
                            'heatingCurveEnabled',
                            !activeNode.settings?.heatingCurveEnabled
                          )
                        }
                        className={`w-12 h-6 rounded-full relative transition-colors ${
                          activeNode.settings?.heatingCurveEnabled
                            ? 'bg-orange-500'
                            : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`absolute top-1 left-1 bg-white w-4 h-4 rounded-full transition-transform ${
                            activeNode.settings?.heatingCurveEnabled
                              ? 'translate-x-6'
                              : ''
                          }`}
                        />
                      </button>
                    </div>

                    <div className="bg-white border border-orange-100 rounded-lg p-3 text-sm flex justify-between items-center">
                      <span className="text-slate-600 font-semibold">
                        Départ calculé
                      </span>
                      <span className="font-extrabold text-orange-600">
                        {Math.round(
                          getHeatingCurveTargetTemp(
                            activeNode,
                            activeNodeComp,
                            systemSettings
                          )
                        )}{' '}
                        °C
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[10px]">
                      <div className="bg-white border border-orange-100 rounded-lg p-2">
                        <div className="text-slate-400">Extérieur</div>
                        <div className="font-bold">
                          {systemSettings.outdoorTemp} °C
                        </div>
                      </div>
                      <div className="bg-white border border-orange-100 rounded-lg p-2">
                        <div className="text-slate-400">Intérieur</div>
                        <div className="font-bold">
                          {systemSettings.indoorTemp} °C
                        </div>
                      </div>
                      <div className="bg-white border border-orange-100 rounded-lg p-2">
                        <div className="text-slate-400">Consigne</div>
                        <div className="font-bold">
                          {systemSettings.indoorSetpoint} °C
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase">
                          Pente
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          value={
                            activeNode.settings?.heatingCurveSlope ??
                            systemSettings.heatingCurveSlope
                          }
                          onChange={(e) =>
                            updateNodeSetting(
                              activeNode.id,
                              'heatingCurveSlope',
                              Number(e.target.value)
                            )
                          }
                          className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase">
                          Parallèle
                        </label>
                        <input
                          type="number"
                          step="1"
                          value={
                            activeNode.settings?.heatingCurveOffset ??
                            systemSettings.heatingCurveOffset
                          }
                          onChange={(e) =>
                            updateNodeSetting(
                              activeNode.id,
                              'heatingCurveOffset',
                              Number(e.target.value)
                            )
                          }
                          className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase">
                          Influence ambiance
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          value={
                            activeNode.settings?.indoorInfluence ??
                            systemSettings.indoorInfluence
                          }
                          onChange={(e) =>
                            updateNodeSetting(
                              activeNode.id,
                              'indoorInfluence',
                              Number(e.target.value)
                            )
                          }
                          className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase">
                          Départ mini
                        </label>
                        <input
                          type="number"
                          step="1"
                          value={
                            activeNode.settings?.minFlowTemp ??
                            systemSettings.minFlowTemp
                          }
                          onChange={(e) =>
                            updateNodeSetting(
                              activeNode.id,
                              'minFlowTemp',
                              Number(e.target.value)
                            )
                          }
                          className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase">
                          Départ maxi
                        </label>
                        <input
                          type="number"
                          step="1"
                          value={
                            activeNode.settings?.maxFlowTemp ??
                            systemSettings.maxFlowTemp
                          }
                          onChange={(e) =>
                            updateNodeSetting(
                              activeNode.id,
                              'maxFlowTemp',
                              Number(e.target.value)
                            )
                          }
                          className="w-full border border-slate-200 rounded-lg px-2 py-1 text-sm"
                        />
                      </div>
                    </div>

                    <p className="text-[10px] text-orange-800/80 leading-tight">
                      Formule simplifiée : départ = consigne intérieure +
                      parallèle + pente × (consigne intérieure - extérieur) +
                      influence × (consigne intérieure - intérieur), limité par
                      départ mini/maxi. Les températures générales se règlent
                      dans le panneau Installation.
                    </p>
                  </div>
                )}

                {[
                  'valve',
                  'balance_valve',
                  'check_valve',
                  'dir_valve',
                  'fill_valve',
                  'disconnect',
                ].includes(activeNode.type) && (
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block">
                      Type de vanne / robinetterie
                    </label>
                    <select
                      value={
                        activeNode.settings?.valveType ??
                        (activeNode.type === 'disconnect'
                          ? 'disconnecteur'
                          : activeNode.type === 'check_valve'
                          ? 'clapet'
                          : activeNode.type === 'balance_valve'
                          ? 'equi'
                          : 'boisseau')
                      }
                      onChange={(e) => {
                        const preset = VALVE_PRESETS[e.target.value];
                        updateNodeSettings(activeNode.id, {
                          valveType: e.target.value,
                          pressureDrop: preset.pressureDropRef,
                          kv: preset.kv,
                        });
                      }}
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white"
                    >
                      {Object.entries(VALVE_PRESETS).map(
                        ([key, preset]: [string, any]) => (
                          <option key={key} value={key}>
                            {preset.label}
                          </option>
                        )
                      )}
                    </select>
                    <p className="text-[10px] text-slate-400 mt-1 leading-tight">
                      {
                        VALVE_PRESETS[
                          activeNode.settings?.valveType ??
                            (activeNode.type === 'disconnect'
                              ? 'disconnecteur'
                              : activeNode.type === 'check_valve'
                              ? 'clapet'
                              : activeNode.type === 'balance_valve'
                              ? 'equi'
                              : 'boisseau')
                        ]?.description
                      }
                    </p>
                  </div>
                )}

                {activeNode.type === 'dir_valve' && (
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block">
                      Orientation de la vanne directionnelle
                    </label>
                    <select
                      value={activeNode.settings?.directionMode ?? 'all'}
                      onChange={(e) =>
                        updateNodeSetting(
                          activeNode.id,
                          'directionMode',
                          e.target.value
                        )
                      }
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white"
                    >
                      <option value="all">Toutes les sorties ouvertes</option>
                      <option value="0">Sortie A uniquement</option>
                      <option value="1">Sortie B uniquement</option>
                      <option value="2">Sortie C uniquement</option>
                    </select>
                    <p className="text-[10px] text-slate-400 mt-1 leading-tight">
                      Les sorties A, B et C correspondent aux tuyaux sortants
                      dans leur ordre de création.
                    </p>
                  </div>
                )}

                {activeNode.type === 'mix_valve' && (
                  <div className="space-y-4 bg-pink-50/40 border border-pink-100 rounded-xl p-3">
                    <h4 className="text-xs font-bold text-pink-800 uppercase tracking-wider">
                      Mitigeur thermostatique
                    </h4>
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                        <span>Consigne sortie</span>
                        <span className="text-pink-600 bg-white px-2 py-0.5 rounded">
                          {activeNode.settings?.targetTemp ??
                            activeNodeComp.targetTemp ??
                            38}
                          °C
                        </span>
                      </label>
                      <input
                        type="range"
                        min="25"
                        max="60"
                        step="1"
                        value={
                          activeNode.settings?.targetTemp ??
                          activeNodeComp.targetTemp ??
                          38
                        }
                        onChange={(e) =>
                          updateNodeSetting(
                            activeNode.id,
                            'targetTemp',
                            Number(e.target.value)
                          )
                        }
                        className="w-full accent-pink-600"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                        <span>Température maximale sécurité</span>
                        <span className="text-pink-600 bg-white px-2 py-0.5 rounded">
                          {activeNode.settings?.maxTemp ??
                            activeNodeComp.maxTemp ??
                            50}
                          °C
                        </span>
                      </label>
                      <input
                        type="range"
                        min="35"
                        max="70"
                        step="1"
                        value={
                          activeNode.settings?.maxTemp ??
                          activeNodeComp.maxTemp ??
                          50
                        }
                        onChange={(e) =>
                          updateNodeSetting(
                            activeNode.id,
                            'maxTemp',
                            Number(e.target.value)
                          )
                        }
                        className="w-full accent-pink-600"
                      />
                    </div>
                  </div>
                )}

                {['tank', 'mix_bottle'].includes(activeNode.type) && (
                  <div className="space-y-4 bg-indigo-50/40 border border-indigo-100 rounded-xl p-3">
                    <h4 className="text-xs font-bold text-indigo-800 uppercase tracking-wider">
                      Stockage / séparation hydraulique
                    </h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">
                          Volume
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={
                            activeNode.settings?.volumeL ??
                            activeNodeComp.volumeL ??
                            20
                          }
                          onChange={(e) =>
                            updateNodeSetting(
                              activeNode.id,
                              'volumeL',
                              Number(e.target.value)
                            )
                          }
                          className="w-full border border-indigo-200 rounded-lg px-2 py-1.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">
                          T° stockée
                        </label>
                        <input
                          type="number"
                          step="1"
                          value={
                            activeNode.settings?.storedTemp ??
                            activeNodeComp.storedTemp ??
                            50
                          }
                          onChange={(e) =>
                            updateNodeSetting(
                              activeNode.id,
                              'storedTemp',
                              Number(e.target.value)
                            )
                          }
                          className="w-full border border-indigo-200 rounded-lg px-2 py-1.5 text-sm"
                        />
                      </div>
                    </div>
                    {activeNode.type === 'tank' && (
                      <div>
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                          <span>Influence du stockage</span>
                          <span className="bg-white px-2 py-0.5 rounded">
                            {Math.round(
                              (activeNode.settings?.mixingFactor ??
                                activeNodeComp.mixingFactor ??
                                0.35) * 100
                            )}
                            %
                          </span>
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={
                            activeNode.settings?.mixingFactor ??
                            activeNodeComp.mixingFactor ??
                            0.35
                          }
                          onChange={(e) =>
                            updateNodeSetting(
                              activeNode.id,
                              'mixingFactor',
                              Number(e.target.value)
                            )
                          }
                          className="w-full accent-indigo-600"
                        />
                      </div>
                    )}
                  </div>
                )}

                {activeNode.type === 'filter' && (
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                      <span>Encrassement filtre</span>
                      <span className="bg-amber-50 text-amber-700 px-2 py-0.5 rounded">
                        {activeNode.settings?.foulingPercent ??
                          activeNodeComp.foulingPercent ??
                          0}
                        %
                      </span>
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      value={
                        activeNode.settings?.foulingPercent ??
                        activeNodeComp.foulingPercent ??
                        0
                      }
                      onChange={(e) =>
                        updateNodeSettings(activeNode.id, {
                          foulingPercent: Number(e.target.value),
                          pressureDrop:
                            0.1 + (Number(e.target.value) / 100) * 0.8,
                        })
                      }
                      className="w-full accent-amber-700"
                    />
                  </div>
                )}

                {activeNode.type === 'air_sep' && (
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                      <span>Efficacité purge</span>
                      <span className="bg-sky-50 text-sky-700 px-2 py-0.5 rounded">
                        {activeNode.settings?.purgeEfficiency ??
                          activeNodeComp.purgeEfficiency ??
                          80}
                        %
                      </span>
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      value={
                        activeNode.settings?.purgeEfficiency ??
                        activeNodeComp.purgeEfficiency ??
                        80
                      }
                      onChange={(e) =>
                        updateNodeSetting(
                          activeNode.id,
                          'purgeEfficiency',
                          Number(e.target.value)
                        )
                      }
                      className="w-full accent-sky-500"
                    />
                  </div>
                )}

                {['safety', 'safety_valve'].includes(activeNode.type) && (
                  <div className="space-y-3">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                      <span>Pression de tarage</span>
                      <span className="bg-red-50 text-red-700 px-2 py-0.5 rounded">
                        {activeNode.settings?.setPressure ??
                          activeNodeComp.setPressure ??
                          3}{' '}
                        bar
                      </span>
                    </label>
                    <input
                      type="range"
                      min="1"
                      max="10"
                      step="0.1"
                      value={
                        activeNode.settings?.setPressure ??
                        activeNodeComp.setPressure ??
                        3
                      }
                      onChange={(e) =>
                        updateNodeSetting(
                          activeNode.id,
                          'setPressure',
                          Number(e.target.value)
                        )
                      }
                      className="w-full accent-red-600"
                    />
                    <p className="text-[10px] text-slate-400 leading-tight">
                      Si la pression au point dépasse le tarage, l’organe est
                      considéré en décharge et la pression affichée est limitée.
                    </p>
                  </div>
                )}

                {['exp_vessel', 'expansion_vessel'].includes(
                  activeNode.type
                ) && (
                  <div className="space-y-3 bg-red-50/30 border border-red-100 rounded-xl p-3">
                    <h4 className="text-xs font-bold text-red-800 uppercase tracking-wider">
                      Vase d’expansion
                    </h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">
                          Précharge
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.1"
                          value={
                            activeNode.settings?.prechargeBar ??
                            activeNodeComp.prechargeBar ??
                            1.5
                          }
                          onChange={(e) =>
                            updateNodeSetting(
                              activeNode.id,
                              'prechargeBar',
                              Number(e.target.value)
                            )
                          }
                          className="w-full border border-red-200 rounded-lg px-2 py-1.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">
                          Volume vase
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={
                            activeNode.settings?.volumeL ??
                            activeNodeComp.volumeL ??
                            18
                          }
                          onChange={(e) =>
                            updateNodeSetting(
                              activeNode.id,
                              'volumeL',
                              Number(e.target.value)
                            )
                          }
                          className="w-full border border-red-200 rounded-lg px-2 py-1.5 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {activeNode.type === 'manifold' && (
                  <div className="space-y-3">
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                        <span>Nombre de départs</span>
                        <span className="bg-cyan-50 text-cyan-700 px-2 py-0.5 rounded">
                          {activeNode.settings?.outletsCount ??
                            activeNodeComp.outletsCount ??
                            4}
                        </span>
                      </label>
                      <input
                        type="range"
                        min="1"
                        max="12"
                        step="1"
                        value={
                          activeNode.settings?.outletsCount ??
                          activeNodeComp.outletsCount ??
                          4
                        }
                        onChange={(e) =>
                          updateNodeSetting(
                            activeNode.id,
                            'outletsCount',
                            Number(e.target.value)
                          )
                        }
                        className="w-full accent-cyan-700"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                        <span>Débit par branche</span>
                        <span className="bg-cyan-50 text-cyan-700 px-2 py-0.5 rounded">
                          {activeNode.settings?.branchFlowLph ??
                            activeNodeComp.branchFlowLph ??
                            250}{' '}
                          L/h
                        </span>
                      </label>
                      <input
                        type="range"
                        min="50"
                        max="1000"
                        step="50"
                        value={
                          activeNode.settings?.branchFlowLph ??
                          activeNodeComp.branchFlowLph ??
                          250
                        }
                        onChange={(e) =>
                          updateNodeSetting(
                            activeNode.id,
                            'branchFlowLph',
                            Number(e.target.value)
                          )
                        }
                        className="w-full accent-cyan-700"
                      />
                    </div>
                  </div>
                )}

                {activeNodeComp.targetTemp !== undefined &&
                  activeNode.type !== 'valve_3w' &&
                  activeNodeComp.powerKw === undefined &&
                  activeNode.type !== 'pac' && (
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                        <span>
                          <Thermometer size={14} className="inline mr-1" />{' '}
                          Température imposée
                        </span>
                        <span className="text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                          {activeNode.settings?.targetTemp ??
                            activeNodeComp.targetTemp}
                          °C
                        </span>
                      </label>
                      <input
                        type="range"
                        min="0"
                        max="90"
                        step="1"
                        value={
                          activeNode.settings?.targetTemp ??
                          activeNodeComp.targetTemp
                        }
                        onChange={(e) =>
                          updateNodeSetting(
                            activeNode.id,
                            'targetTemp',
                            Number(e.target.value)
                          )
                        }
                        className="w-full accent-blue-600"
                      />
                    </div>
                  )}

                {activeNodeComp.pressureOut !== undefined && (
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                      <span>
                        <Gauge size={14} className="inline mr-1" /> Pression
                        disponible
                      </span>
                      <span className="text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                        {(
                          activeNode.settings?.pressureOut ??
                          activeNodeComp.pressureOut
                        ).toFixed(1)}{' '}
                        bar
                      </span>
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="8"
                      step="0.1"
                      value={
                        activeNode.settings?.pressureOut ??
                        activeNodeComp.pressureOut
                      }
                      onChange={(e) =>
                        updateNodeSetting(
                          activeNode.id,
                          'pressureOut',
                          Number(e.target.value)
                        )
                      }
                      className="w-full accent-blue-600"
                    />
                  </div>
                )}

                {activeNode.type === 'pump' && (
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block">
                      État du circulateur
                    </label>
                    <button
                      onClick={() =>
                        setNodes((nodes: any[]) =>
                          nodes.map((n: any) =>
                            n.id === activeNode.id
                              ? {
                                  ...n,
                                  state:
                                    n.state === 'closed' ? 'open' : 'closed',
                                }
                              : n
                          )
                        )
                      }
                      className={`w-full py-2 rounded-lg font-bold text-sm transition-colors border ${
                        activeNode.state === 'closed'
                          ? 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100'
                          : 'bg-emerald-50 text-emerald-600 border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      {activeNode.state === 'closed'
                        ? 'Circulateur arrêté'
                        : 'Circulateur en marche'}
                    </button>
                    <p className="text-[10px] text-slate-400 mt-1 leading-tight">
                      À l’arrêt, le circulateur ne crée plus de hauteur
                      manométrique. Il ne joue pas le rôle d’une vanne
                      d’isolement.
                    </p>
                  </div>
                )}

                {activeNodeComp.interactive &&
                  activeNode.type !== 'valve_3w' &&
                  activeNode.type !== 'pump' && (
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block">
                        État de l’organe
                      </label>
                      <button
                        onClick={() =>
                          setNodes((nodes: any[]) =>
                            nodes.map((n: any) =>
                              n.id === activeNode.id
                                ? {
                                    ...n,
                                    state:
                                      n.state === 'closed' ? 'open' : 'closed',
                                  }
                                : n
                            )
                          )
                        }
                        className={`w-full py-2 rounded-lg font-bold text-sm transition-colors border ${
                          activeNode.state === 'closed'
                            ? 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100'
                            : 'bg-emerald-50 text-emerald-600 border-emerald-200 hover:bg-emerald-100'
                        }`}
                      >
                        {activeNode.state === 'closed'
                          ? 'Organe fermé'
                          : 'Organe ouvert'}
                      </button>
                    </div>
                  )}

                {(activeNodeComp.pressureDrop !== undefined ||
                  activeNodeComp.pressureDropRef !== undefined) &&
                  activeNode.type !== 'pump' &&
                  activeNode.type !== 'source' && (
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                        <span>
                          <Gauge size={14} className="inline mr-1" /> Perte de
                          charge organe
                        </span>
                        <span className="text-red-600 bg-red-50 px-2 py-0.5 rounded">
                          {(
                            activeNode.settings?.pressureDrop ??
                            activeNodeComp.pressureDrop ??
                            activeNodeComp.pressureDropRef ??
                            0
                          ).toFixed(2)}{' '}
                          bar à {REF_FLOW_LPH} L/h
                        </span>
                      </label>
                      <input
                        type="range"
                        min="0"
                        max="2"
                        step="0.01"
                        value={
                          activeNode.settings?.pressureDrop ??
                          activeNodeComp.pressureDrop ??
                          activeNodeComp.pressureDropRef ??
                          0
                        }
                        onChange={(e) =>
                          updateNodeSetting(
                            activeNode.id,
                            'pressureDrop',
                            Number(e.target.value)
                          )
                        }
                        className="w-full accent-red-600"
                      />
                      <p className="text-[10px] text-slate-400 mt-1">
                        La perte réelle est recalculée avec le débit : Δp ≈ Δp
                        ref × (Q/Qref)².
                      </p>
                    </div>
                  )}

                {activeNodeComp.powerW !== undefined && (
                  <div className="space-y-4">
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block">
                        Mode de puissance
                      </label>
                      <select
                        value={
                          activeNode.settings?.emitterModel ??
                          activeNodeComp.emitterModel ??
                          'fixed'
                        }
                        onChange={(e) =>
                          updateNodeSetting(
                            activeNode.id,
                            'emitterModel',
                            e.target.value
                          )
                        }
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white"
                      >
                        <option value="fixed">
                          Mode BP - puissance imposée à retirer de l'eau
                        </option>
                        <option value="nominalCurve">
                          Mode fabricant - puissance corrigée par le régime
                          d'eau
                        </option>
                      </select>
                      <p className="text-[10px] text-slate-400 mt-1 leading-tight">
                        Pour lire facilement les retours, utilise le mode BP :
                        le radiateur retire la puissance réglée avec la formule
                        P = Q × 1,163 × ΔT. Le mode fabricant sert plutôt à
                        simuler une puissance nominale qui varie avec le régime
                        d’eau.
                      </p>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                        <span>
                          <Zap size={14} className="inline mr-1" /> Puissance
                          nominale
                        </span>
                        <span className="text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                          {activeNode.settings?.powerW ?? activeNodeComp.powerW}{' '}
                          W
                        </span>
                      </label>
                      <input
                        type="range"
                        min="0"
                        max="8000"
                        step="50"
                        value={
                          activeNode.settings?.powerW ?? activeNodeComp.powerW
                        }
                        onChange={(e) =>
                          updateNodeSetting(
                            activeNode.id,
                            'powerW',
                            Number(e.target.value)
                          )
                        }
                        className="w-full accent-blue-600"
                      />
                    </div>
                    <div className="bg-emerald-50 border border-emerald-100 rounded-lg p-3 text-xs space-y-1">
                      <div className="flex justify-between">
                        <span className="text-slate-500">
                          Débit de branche :
                        </span>
                        <strong className="text-emerald-700">
                          {Math.round(
                            (nodeFlowRates as any)[activeNode.id] ?? 0
                          )}{' '}
                          L/h
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">
                          Puissance prise à l'eau :
                        </span>
                        <strong>
                          {(
                            (nodeThermalPowers as any)[activeNode.id] ?? 0
                          ).toFixed(2)}{' '}
                          kW
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">ΔT eau calculé :</span>
                        <strong>
                          {(((nodeFlowRates as any)[activeNode.id] ?? 0) > 0
                            ? (((nodeThermalPowers as any)[activeNode.id] ??
                                0) *
                                1000) /
                              (((nodeFlowRates as any)[activeNode.id] ?? 1) *
                                CP_WATER)
                            : 0
                          ).toFixed(1)}{' '}
                          °C
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">
                          T° retour radiateur :
                        </span>
                        <strong>
                          {nodeTemps[activeNode.id] !== undefined
                            ? `${Math.round(nodeTemps[activeNode.id])} °C`
                            : '-'}
                        </strong>
                      </div>
                      <p className="text-[10px] text-emerald-700 leading-tight pt-1">
                        Le retour est calculé avec ΔT = P / (Q × 1,163). Si le
                        débit de branche est très élevé ou si le radiateur ne
                        prend que 1 à 2 kW, la chute de température reste
                        faible. Pour un retour environ 10 °C plus froid, il faut
                        environ Q = P / (1,163 × 10).
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">
                          Ambiance initiale
                        </label>
                        <input
                          type="number"
                          step="1"
                          value={
                            activeNode.settings?.initialRoomTemp ??
                            activeNode.settings?.roomTemp ??
                            systemSettings.defaultEmitterRoomTemp ??
                            systemSettings.indoorTemp ??
                            activeNodeComp.roomTemp ??
                            20
                          }
                          onChange={(e) => {
                            updateNodeSetting(
                              activeNode.id,
                              'initialRoomTemp',
                              Number(e.target.value)
                            );
                            setRoomStates((prev) => ({
                              ...prev,
                              [activeNode.id]: { temp: Number(e.target.value) },
                            }));
                          }}
                          className="w-full border border-slate-200 rounded-lg px-2 py-1.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">
                          Déperdition local W/K
                        </label>
                        <input
                          type="number"
                          step="10"
                          value={
                            activeNode.settings?.heatLossWK ??
                            systemSettings.defaultHeatLossWK ??
                            DEFAULT_SYSTEM_SETTINGS.defaultHeatLossWK
                          }
                          onChange={(e) =>
                            updateNodeSetting(
                              activeNode.id,
                              'heatLossWK',
                              Number(e.target.value)
                            )
                          }
                          className="w-full border border-slate-200 rounded-lg px-2 py-1.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">
                          Inertie local kWh/K
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          value={
                            activeNode.settings?.thermalCapacityKWhK ??
                            systemSettings.defaultThermalCapacityKWhK ??
                            DEFAULT_SYSTEM_SETTINGS.defaultThermalCapacityKWhK
                          }
                          onChange={(e) =>
                            updateNodeSetting(
                              activeNode.id,
                              'thermalCapacityKWhK',
                              Number(e.target.value)
                            )
                          }
                          className="w-full border border-slate-200 rounded-lg px-2 py-1.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">
                          ΔT nominal
                        </label>
                        <input
                          type="number"
                          step="1"
                          value={
                            activeNode.settings?.designDeltaT ??
                            activeNodeComp.designDeltaT ??
                            50
                          }
                          onChange={(e) =>
                            updateNodeSetting(
                              activeNode.id,
                              'designDeltaT',
                              Number(e.target.value)
                            )
                          }
                          className="w-full border border-slate-200 rounded-lg px-2 py-1.5 text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                        <span>Exposant émetteur n</span>
                        <span className="bg-slate-100 px-2 py-0.5 rounded">
                          {activeNode.settings?.exponent ??
                            activeNodeComp.exponent ??
                            1.3}
                        </span>
                      </label>
                      <input
                        type="range"
                        min="1"
                        max="1.5"
                        step="0.05"
                        value={
                          activeNode.settings?.exponent ??
                          activeNodeComp.exponent ??
                          1.3
                        }
                        onChange={(e) =>
                          updateNodeSetting(
                            activeNode.id,
                            'exponent',
                            Number(e.target.value)
                          )
                        }
                        className="w-full accent-blue-600"
                      />
                    </div>
                    <div className="bg-slate-100 rounded-lg p-3 text-xs border border-slate-200">
                      <div className="flex justify-between">
                        <span className="text-slate-500">
                          Puissance réelle estimée :
                        </span>
                        <strong>
                          {(
                            (nodeThermalPowers as any)[activeNode.id] ?? 0
                          ).toFixed(2)}{' '}
                          kW
                        </strong>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-2 leading-tight">
                        En mode puissance imposée, cette valeur correspond à la
                        charge réellement retirée au réseau. En mode nominal,
                        elle est corrigée selon le régime d'eau, la température
                        de pièce et l'exposant de l'émetteur.
                      </p>
                    </div>
                  </div>
                )}

                {activeNode.type === 'pac' && (
                  <div className="space-y-4 bg-orange-50/40 border border-orange-100 rounded-xl p-3">
                    <h4 className="text-xs font-bold text-orange-800 uppercase tracking-wider">
                      Pompe à chaleur
                    </h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">
                          P électrique
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.1"
                          value={
                            activeNode.settings?.electricPowerKw ??
                            activeNodeComp.electricPowerKw ??
                            3.5
                          }
                          onChange={(e) =>
                            updateNodeSetting(
                              activeNode.id,
                              'electricPowerKw',
                              Number(e.target.value)
                            )
                          }
                          className="w-full border border-orange-200 rounded-lg px-2 py-1.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">
                          COP
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="8"
                          step="0.1"
                          value={
                            activeNode.settings?.cop ??
                            activeNodeComp.cop ??
                            3.5
                          }
                          onChange={(e) =>
                            updateNodeSetting(
                              activeNode.id,
                              'cop',
                              Number(e.target.value)
                            )
                          }
                          className="w-full border border-orange-200 rounded-lg px-2 py-1.5 text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                        <span>
                          <Thermometer size={14} className="inline mr-1" />{' '}
                          Température de départ
                        </span>
                        <span className="text-orange-600 bg-white px-2 py-0.5 rounded">
                          {activeNode.settings?.targetTemp ??
                            activeNodeComp.targetTemp}
                          °C
                        </span>
                      </label>
                      <input
                        type="range"
                        min="25"
                        max="65"
                        step="1"
                        value={
                          activeNode.settings?.targetTemp ??
                          activeNodeComp.targetTemp
                        }
                        onChange={(e) =>
                          updateNodeSetting(
                            activeNode.id,
                            'targetTemp',
                            Number(e.target.value)
                          )
                        }
                        className="w-full accent-orange-600"
                      />
                    </div>
                    <div className="bg-white rounded-lg p-3 text-xs border border-orange-100">
                      <div className="flex justify-between">
                        <span className="text-slate-500">
                          Puissance thermique max :
                        </span>
                        <strong>
                          {getThermalPowerKw(
                            activeNode,
                            activeNodeComp
                          ).toFixed(1)}{' '}
                          kW
                        </strong>
                      </div>
                      <div className="flex justify-between mt-1">
                        <span className="text-slate-500">
                          Puissance réellement transmise :
                        </span>
                        <strong>
                          {(
                            (nodeThermalPowers as any)[activeNode.id] ?? 0
                          ).toFixed(2)}{' '}
                          kW
                        </strong>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-2 leading-tight">
                        La PAC chauffe selon P thermique = P électrique × COP,
                        puis limite la sortie à la consigne.
                      </p>
                    </div>
                  </div>
                )}

                {activeNodeComp.powerKw !== undefined &&
                  activeNode.type !== 'pac' && (
                    <div className="space-y-4">
                      <div>
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                          <span>
                            <Zap size={14} className="inline mr-1" /> Puissance
                            Max
                          </span>
                          <span className="text-red-600 bg-red-50 px-2 py-0.5 rounded">
                            {activeNode.settings?.powerKw ??
                              activeNodeComp.powerKw}{' '}
                            kW
                          </span>
                        </label>
                        <input
                          type="range"
                          min="1"
                          max="50"
                          step="1"
                          value={
                            activeNode.settings?.powerKw ??
                            activeNodeComp.powerKw
                          }
                          onChange={(e) =>
                            updateNodeSetting(
                              activeNode.id,
                              'powerKw',
                              Number(e.target.value)
                            )
                          }
                          className="w-full accent-red-600"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                          <span>
                            <Thermometer size={14} className="inline mr-1" />{' '}
                            Consigne T°C
                          </span>
                          <span className="text-orange-600 bg-orange-50 px-2 py-0.5 rounded">
                            {activeNode.settings?.targetTemp ??
                              activeNodeComp.targetTemp}
                            °C
                          </span>
                        </label>
                        <input
                          type="range"
                          min="20"
                          max="90"
                          step="1"
                          value={
                            activeNode.settings?.targetTemp ??
                            activeNodeComp.targetTemp
                          }
                          onChange={(e) =>
                            updateNodeSetting(
                              activeNode.id,
                              'targetTemp',
                              Number(e.target.value)
                            )
                          }
                          className="w-full accent-orange-600"
                        />
                      </div>
                      <div className="bg-slate-100 rounded-lg p-3 text-xs border border-slate-200">
                        <div className="flex justify-between">
                          <span className="text-slate-500">
                            Puissance réellement transmise :
                          </span>
                          <strong>
                            {(
                              (nodeThermalPowers as any)[activeNode.id] ?? 0
                            ).toFixed(2)}{' '}
                            kW
                          </strong>
                        </div>
                      </div>
                    </div>
                  )}

                {activeNodeComp.flowRate !== undefined && (
                  <div className="space-y-4">
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                        <span>
                          <Activity size={14} className="inline mr-1" /> Débit
                          max pompe
                        </span>
                        <span className="text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">
                          {activeNode.settings?.flowMaxLph ??
                            activeNodeComp.flowMaxLph ??
                            2500}{' '}
                          L/h
                        </span>
                      </label>
                      <input
                        type="range"
                        min="500"
                        max="8000"
                        step="100"
                        value={
                          activeNode.settings?.flowMaxLph ??
                          activeNodeComp.flowMaxLph ??
                          2500
                        }
                        onChange={(e) =>
                          updateNodeSetting(
                            activeNode.id,
                            'flowMaxLph',
                            Number(e.target.value)
                          )
                        }
                        className="w-full accent-emerald-600"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                        <span>
                          <Gauge size={14} className="inline mr-1" /> Hauteur
                          max HMT
                        </span>
                        <span className="text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">
                          {(
                            activeNode.settings?.headMaxMCE ??
                            activeNodeComp.headMaxMCE ??
                            6
                          ).toFixed(1)}{' '}
                          mCE
                        </span>
                      </label>
                      <input
                        type="range"
                        min="1"
                        max="15"
                        step="0.5"
                        value={
                          activeNode.settings?.headMaxMCE ??
                          activeNodeComp.headMaxMCE ??
                          6
                        }
                        onChange={(e) =>
                          updateNodeSetting(
                            activeNode.id,
                            'headMaxMCE',
                            Number(e.target.value)
                          )
                        }
                        className="w-full accent-emerald-600"
                      />
                    </div>

                    <div className="bg-slate-100 p-3 rounded-lg border border-slate-200">
                      <h4 className="text-xs font-bold text-slate-600 mb-2 uppercase tracking-wider">
                        Point de fonctionnement
                      </h4>
                      <div className="flex justify-between items-center mb-1 text-sm">
                        <span className="text-slate-500">
                          Perte de charge totale :
                        </span>
                        <span className="font-bold text-red-500">
                          {totalPressureDrop.toFixed(3)} bar
                        </span>
                      </div>
                      <div className="flex justify-between items-center mb-1 text-sm">
                        <span className="text-slate-500">
                          Pression pompe dispo. :
                        </span>
                        <span className="font-bold text-emerald-600">
                          {pumpAvailablePressure.toFixed(3)} bar
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-slate-500">Débit effectif :</span>
                        <span className="font-bold text-blue-600">
                          {Math.round(effectiveFlowRate)} L/h
                        </span>
                      </div>
                      {effectiveFlowRate < 50 && (
                        <p className="text-[10px] text-red-500 mt-2 font-bold flex items-center">
                          <AlertCircle size={12} className="mr-1" /> La pompe ne
                          couvre pas les pertes de charge du réseau.
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {activeNode.type === 'valve_3w' && (
                  <div className="space-y-4">
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block">
                        État de la vanne 3 voies
                      </label>
                      <button
                        onClick={() =>
                          setNodes((nodes: any[]) =>
                            nodes.map((n: any) =>
                              n.id === activeNode.id
                                ? {
                                    ...n,
                                    state:
                                      n.state === 'closed' ? 'open' : 'closed',
                                  }
                                : n
                            )
                          )
                        }
                        className={`w-full py-2 rounded-lg font-bold text-sm transition-colors border ${
                          activeNode.state === 'closed'
                            ? 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100'
                            : 'bg-emerald-50 text-emerald-600 border-emerald-200 hover:bg-emerald-100'
                        }`}
                      >
                        {activeNode.state === 'closed'
                          ? 'Vanne 3 voies fermée'
                          : 'Vanne 3 voies ouverte'}
                      </button>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block">
                        Fonction hydraulique
                      </label>
                      <select
                        value={activeNode.settings?.valve3wFunction ?? 'mixing'}
                        onChange={(e) =>
                          updateNodeSetting(
                            activeNode.id,
                            'valve3wFunction',
                            e.target.value
                          )
                        }
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white"
                      >
                        <option value="mixing">
                          Mélange : 2 entrées vers 1 sortie
                        </option>
                        <option value="diverting">
                          Répartition : 1 entrée vers 2 sorties
                        </option>
                      </select>
                    </div>
                    <div className="flex items-center justify-between bg-slate-100 p-3 rounded-lg">
                      <span className="text-sm font-bold text-slate-700">
                        Régulation Auto
                      </span>
                      <button
                        onClick={() =>
                          updateNodeSetting(
                            activeNode.id,
                            'autoMode',
                            !activeNode.settings?.autoMode
                          )
                        }
                        className={`w-12 h-6 rounded-full relative transition-colors ${
                          activeNode.settings?.autoMode
                            ? 'bg-fuchsia-500'
                            : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`absolute top-1 left-1 bg-white w-4 h-4 rounded-full transition-transform ${
                            activeNode.settings?.autoMode ? 'translate-x-6' : ''
                          }`}
                        />
                      </button>
                    </div>

                    {!activeNode.settings?.autoMode && (
                      <div>
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                          <span>
                            <Waypoints size={14} className="inline mr-1" />{' '}
                            Ratio Manuel
                          </span>
                          <span className="text-fuchsia-600 bg-fuchsia-50 px-2 py-0.5 rounded">
                            {Math.round(activeNode.settings?.mixRatio ?? 50)}%
                            Voie A
                          </span>
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="1"
                          value={activeNode.settings?.mixRatio ?? 50}
                          onChange={(e) =>
                            updateNodeSetting(
                              activeNode.id,
                              'mixRatio',
                              Number(e.target.value)
                            )
                          }
                          className="w-full accent-fuchsia-600"
                        />
                      </div>
                    )}

                    {activeNode.settings?.autoMode && (
                      <div className="border border-fuchsia-200 bg-fuchsia-50/50 p-3 rounded-lg">
                        <label className="text-xs font-bold text-fuchsia-800 uppercase tracking-wider mb-2 flex items-center justify-between">
                          <span>
                            <Thermometer size={14} className="inline mr-1" />{' '}
                            Consigne Mélange
                          </span>
                          <span className="text-fuchsia-700 bg-white shadow-sm px-2 py-0.5 rounded">
                            {activeNode.settings?.targetTemp ??
                              activeNodeComp.targetTemp}
                            °C
                          </span>
                        </label>
                        <input
                          type="range"
                          min="15"
                          max="80"
                          step="1"
                          value={
                            activeNode.settings?.targetTemp ??
                            activeNodeComp.targetTemp
                          }
                          onChange={(e) =>
                            updateNodeSetting(
                              activeNode.id,
                              'targetTemp',
                              Number(e.target.value)
                            )
                          }
                          className="w-full accent-fuchsia-600"
                        />

                        <div className="mt-4 pt-3 border-t border-fuchsia-200">
                          <div className="flex justify-between text-[10px] font-bold text-fuchsia-600 mb-1 uppercase tracking-wider">
                            <span>Mélange en cours</span>
                            <span>
                              {Math.round(activeNode.settings?.mixRatio ?? 50)}%
                              Voie A
                            </span>
                          </div>
                          <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                            <div
                              className="bg-fuchsia-500 h-full transition-all duration-100"
                              style={{
                                width: `${
                                  activeNode.settings?.mixRatio ?? 50
                                }%`,
                              }}
                            />
                          </div>
                        </div>

                        {activeValve3wDiagnostic?.impossible && (
                          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                            <p className="font-bold flex items-center mb-1">
                              <AlertCircle size={13} className="mr-1" />{' '}
                              Consigne non atteignable
                            </p>
                            <p className="leading-snug">
                              {activeValve3wDiagnostic.message}
                            </p>
                            <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                              <div className="rounded bg-white/70 p-2">
                                <span className="block text-amber-600">
                                  Plage disponible
                                </span>
                                <strong>
                                  {activeValve3wDiagnostic.minTemp !== undefined
                                    ? Math.round(
                                        activeValve3wDiagnostic.minTemp
                                      )
                                    : '-'}{' '}
                                  °C à{' '}
                                  {activeValve3wDiagnostic.maxTemp !== undefined
                                    ? Math.round(
                                        activeValve3wDiagnostic.maxTemp
                                      )
                                    : '-'}{' '}
                                  °C
                                </strong>
                              </div>
                              <div className="rounded bg-white/70 p-2">
                                <span className="block text-amber-600">
                                  Sortie actuelle
                                </span>
                                <strong>
                                  {activeValve3wDiagnostic.outputTemp !==
                                  undefined
                                    ? Math.round(
                                        activeValve3wDiagnostic.outputTemp
                                      )
                                    : '-'}{' '}
                                  °C
                                </strong>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {activeNode.settings?.autoMode &&
                      activeValve3wDiagnostic &&
                      !activeValve3wDiagnostic.impossible &&
                      activeValve3wDiagnostic.incoming.length >= 2 && (
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                          <p className="font-bold">Consigne atteignable</p>
                          <p>
                            La consigne se trouve dans la plage de température
                            disponible aux entrées de la vanne.
                          </p>
                        </div>
                      )}

                    <div className="bg-slate-100 p-3 rounded-lg text-xs">
                      <p className="font-semibold text-slate-600 mb-1">
                        Entrées détectées :
                      </p>
                      <ul className="list-disc pl-4 text-slate-500 space-y-1">
                        {edges
                          .filter((e: any) => e.to === activeNode.id)
                          .map((e: any, index: number) => {
                            const fromNode = nodes.find(
                              (n: any) => n.id === e.from
                            );
                            const temp = edgeTemps[e.id];
                            return (
                              <li key={e.id}>
                                Voie {index === 0 ? 'A' : 'B'} (depuis{' '}
                                {fromNode?.type}) :{' '}
                                <strong className="text-slate-700">
                                  {temp ? Math.round(temp) + '°C' : '-'}
                                </strong>
                              </li>
                            );
                          })}
                        {edges.filter((e: any) => e.to === activeNode.id)
                          .length === 0 && <li>Aucune entrée connectée.</li>}
                      </ul>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-auto p-5 border-t border-slate-100 bg-slate-50">
                <button
                  onClick={() => {
                    setNodes((nodes: any[]) =>
                      nodes.filter((n: any) => n.id !== activeNode.id)
                    );
                    setEdges((edges: any[]) =>
                      edges.filter(
                        (e: any) =>
                          e.from !== activeNode.id && e.to !== activeNode.id
                      )
                    );
                    setSelectedNode(null);
                  }}
                  className="w-full text-xs bg-white border border-red-200 text-red-600 hover:bg-red-50 py-2 rounded-lg font-bold transition-colors shadow-sm flex justify-center items-center"
                >
                  Supprimer le composant
                </button>
              </div>
            </div>
          )}
      </div>

      {shareModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md relative">
            <button
              onClick={() => setShareModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-800"
            >
              <X size={20} />
            </button>
            <h3 className="text-xl font-bold mb-2 flex items-center">
              <CheckCircle2 className="text-emerald-500 mr-2" /> Schéma
              Sauvegardé
            </h3>
            <p className="text-sm text-slate-600 mb-6">
              Votre schéma interactif est en ligne. Partagez ce lien ou scannez
              le QR code.
            </p>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex items-center mb-6">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="bg-transparent flex-1 text-sm outline-none text-slate-700"
              />
              <button
                onClick={() =>
                  navigator.clipboard
                    .writeText(shareUrl)
                    .then(() => alert('Copié !'))
                    .catch(() => document.execCommand('copy'))
                }
                className="ml-2 text-blue-600 text-sm font-bold hover:underline"
              >
                Copier
              </button>
            </div>

            <div className="flex flex-col items-center justify-center border-t border-slate-100 pt-6">
              <span className="text-xs font-bold text-slate-400 uppercase mb-3">
                <QrCode className="inline mr-1" size={14} /> Scanner sur mobile
              </span>
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(
                  shareUrl
                )}`}
                alt="QR Code"
                className="rounded-lg shadow-sm"
              />
            </div>
          </div>
        </div>
      )}

      <style
        dangerouslySetInnerHTML={{
          __html: `
        @keyframes flow { 0% { stroke-dashoffset: 20; } 100% { stroke-dashoffset: 0; } }
        @media print {
          @page { size: A4 landscape; margin: 8mm; }
          html, body, #root { width: 100%; height: 100%; margin: 0 !important; background: white !important; overflow: hidden !important; }
          .print-hide { display: none !important; }
          .print-area { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; background: white !important; }
          .print-area svg { width: 100% !important; height: 100% !important; }
        }
      `,
        }}
      />
    </div>
  );
}
