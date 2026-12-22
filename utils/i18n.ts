import { AppLanguage } from '../types';

export type I18nKey =
  | 'nav.home'
  | 'nav.layouts'
  | 'nav.takeoff'
  | 'nav.field'
  | 'nav.fieldShort'
  | 'nav.notepad'
  | 'nav.management'
  | 'nav.projects'
  | 'nav.receiving'
  | 'nav.labor'
  | 'nav.settings'
  | 'home.subtitle'
  | 'home.activeJob'
  | 'home.openBom'
  | 'home.tradesmanTools'
  | 'home.customizeTiles'
  | 'home.fieldMode'
  | 'home.fullMode'
  | 'layout.geometry'
  | 'layout.marking'
  | 'layout.board'
  | 'layout.procedures'
  | 'layout.benchMode'
  | 'field.thermal'
  | 'field.tape'
  | 'field.calc'
  | 'field.cam'
  | 'field.plates'
  | 'field.guide'
  | 'bom.shareOrder'
  | 'bom.copyOrder';

const DICT: Record<AppLanguage, Record<I18nKey, string>> = {
  en: {
    'nav.home': 'Home',
    'nav.layouts': 'Layouts',
    'nav.takeoff': 'Take-Off',
    'nav.field': 'Field Tools',
    'nav.fieldShort': 'Field',
    'nav.notepad': 'Notepad',
    'nav.management': 'Management & PM',
    'nav.projects': 'Projects & BOM',
    'nav.receiving': 'Material Receiving',
    'nav.labor': 'Labor & Estimating',
    'nav.settings': 'Settings & Dashboard',
    'home.subtitle': 'Sheet-metal layout patterns, take-offs, thermal tools, and offline job notes.',
    'home.activeJob': 'Active Job',
    'home.openBom': 'Open BOM',
    'home.tradesmanTools': 'Tradesman Tools',
    'home.customizeTiles': 'Customize Tiles',
    'home.fieldMode': 'Field Mode',
    'home.fullMode': 'Full PM + Shop',
    'layout.geometry': 'Geometry',
    'layout.marking': 'Marking Guide',
    'layout.board': 'Drafting Board',
    'layout.procedures': 'Procedures',
    'layout.benchMode': 'Mark & Next',
    'field.thermal': 'Thermal',
    'field.tape': 'Tape',
    'field.calc': 'Calc',
    'field.cam': 'Cam',
    'field.plates': 'Plates',
    'field.guide': 'Guide',
    'bom.shareOrder': 'Share Order',
    'bom.copyOrder': 'Copy Order',
  },
  fr: {
    'nav.home': 'Accueil',
    'nav.layouts': 'Tracés',
    'nav.takeoff': 'Métré',
    'nav.field': 'Outils Terrain',
    'nav.fieldShort': 'Terrain',
    'nav.notepad': 'Bloc-notes',
    'nav.management': 'Gestion & PM',
    'nav.projects': 'Projets & BOM',
    'nav.receiving': 'Réception Matériel',
    'nav.labor': 'Main-d’œuvre',
    'nav.settings': 'Paramètres',
    'home.subtitle': 'Tracés de tôlerie, métrés, calculs thermiques et notes de chantier hors ligne.',
    'home.activeJob': 'Chantier Actif',
    'home.openBom': 'Ouvrir BOM',
    'home.tradesmanTools': 'Outils Métier',
    'home.customizeTiles': 'Personnaliser',
    'home.fieldMode': 'Mode Terrain',
    'home.fullMode': 'Complet PM + Atelier',
    'layout.geometry': 'Géométrie',
    'layout.marking': 'Repérage',
    'layout.board': 'Planche 2D/3D',
    'layout.procedures': 'Procédures',
    'layout.benchMode': 'Tracer & Suivant',
    'field.thermal': 'Thermique',
    'field.tape': 'Ruban',
    'field.calc': 'Calc',
    'field.cam': 'Caméra',
    'field.plates': 'Plaques',
    'field.guide': 'Guide',
    'bom.shareOrder': 'Partager Commande',
    'bom.copyOrder': 'Copier Commande',
  },
  es: {
    'nav.home': 'Inicio',
    'nav.layouts': 'Trazos',
    'nav.takeoff': 'Metrado',
    'nav.field': 'Herramientas',
    'nav.fieldShort': 'Campo',
    'nav.notepad': 'Notas',
    'nav.management': 'Gestión y PM',
    'nav.projects': 'Proyectos y BOM',
    'nav.receiving': 'Recepción',
    'nav.labor': 'Mano de Obra',
    'nav.settings': 'Ajustes',
    'home.subtitle': 'Patrones de lámina, metrados, cálculos térmicos y notas de obra sin conexión.',
    'home.activeJob': 'Obra Activa',
    'home.openBom': 'Abrir BOM',
    'home.tradesmanTools': 'Herramientas de Campo',
    'home.customizeTiles': 'Personalizar',
    'home.fieldMode': 'Modo Campo',
    'home.fullMode': 'Completo PM + Taller',
    'layout.geometry': 'Geometría',
    'layout.marking': 'Marcado',
    'layout.board': 'Tablero 2D/3D',
    'layout.procedures': 'Procedimientos',
    'layout.benchMode': 'Marcar y Siguiente',
    'field.thermal': 'Térmico',
    'field.tape': 'Cinta',
    'field.calc': 'Calc',
    'field.cam': 'Cámara',
    'field.plates': 'Placas',
    'field.guide': 'Guía',
    'bom.shareOrder': 'Compartir Pedido',
    'bom.copyOrder': 'Copiar Pedido',
  },
};

export function t(lang: AppLanguage | undefined, key: I18nKey): string {
  const active = lang && DICT[lang] ? lang : 'en';
  return DICT[active][key] || DICT.en[key];
}
