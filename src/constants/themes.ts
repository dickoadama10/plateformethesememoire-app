import {
  ColorThemePreset,
  CurrencyCode,
  GenerationKey,
  PaymentMethod,
  PlatformSettings,
} from '../types';

export const BOOTSTRAP_ADMIN_EMAIL = 'cimentq@gmail.com';

export const INSTITUTION_NAME =
  "UP Archéologie · Département d'Anthropologie — Université Félix Houphouët-Boigny (UFHB)";

export const INSTITUTION_SHORT = "UP Archéologie · Dép. Anthropologie · UFHB";

export const PAYMENT_METHODS_META: Record<PaymentMethod, { label: string }> = {
  orange_money: { label: 'Orange Money CI' },
  mtn_momo: { label: 'MTN MoMo' },
  moov_money: { label: 'Moov Money' },
  wave: { label: 'Wave Mobile' },
  bank_transfer: { label: 'Virement Bancaire' },
  bank_card: { label: 'Carte Bancaire (Visa / Mastercard)' },
};

export const COLOR_THEMES: ColorThemePreset[] = [
  {
    id: 'eburnie',
    name: "Terre d'Éburnie",
    description: 'Papier archivistique ivoire, vert forêt lagunaire et accent terre cuite.',
    isDark: false,
    bgCanvas: '#FBF9F5',
    bgSurface: '#FFFFFF',
    bgSubtle: '#F2EDE4',
    textPrimary: '#1C1917',
    textMuted: '#57534E',
    borderHairline: 'rgba(28, 25, 23, 0.11)',
    brandPrimary: '#0F5132',
    brandAccent: '#C2590A',
    brandOnPrimary: '#FFFFFF',
  },
  {
    id: 'lapis',
    name: 'Bleu Lapis Académique',
    description: 'Blanc galerie épuré, bleu institutionnel profond et laiton doré.',
    isDark: false,
    bgCanvas: '#F8FAFC',
    bgSurface: '#FFFFFF',
    bgSubtle: '#EFF3F8',
    textPrimary: '#0F172A',
    textMuted: '#475569',
    borderHairline: 'rgba(15, 23, 42, 0.10)',
    brandPrimary: '#1E3A8A',
    brandAccent: '#B45309',
    brandOnPrimary: '#FFFFFF',
  },
  {
    id: 'banco',
    name: 'Forêt du Banco',
    description: 'Brume végétale apaisante, encre sylvestre et bronze artisanal.',
    isDark: false,
    bgCanvas: '#F4F7F5',
    bgSurface: '#FFFFFF',
    bgSubtle: '#E6ECE8',
    textPrimary: '#14221B',
    textMuted: '#4B5E54',
    borderHairline: 'rgba(20, 34, 27, 0.11)',
    brandPrimary: '#14532D',
    brandAccent: '#78350F',
    brandOnPrimary: '#FFFFFF',
  },
  {
    id: 'sorbonne',
    name: 'Bordeaux Classique',
    description: 'Parchemin chaleureux, bordeaux universitaire et encre anthracite.',
    isDark: false,
    bgCanvas: '#FAF7F2',
    bgSurface: '#FFFFFF',
    bgSubtle: '#F1EAE0',
    textPrimary: '#1C1917',
    textMuted: '#5C534A',
    borderHairline: 'rgba(28, 25, 23, 0.12)',
    brandPrimary: '#7F1D1D',
    brandAccent: '#9A3412',
    brandOnPrimary: '#FFFFFF',
  },
  {
    id: 'sahel_cobalt',
    name: 'Sable & Cobalt',
    description: 'Grès clair du Sahel, bleu cobalt franc et ocre solaire.',
    isDark: false,
    bgCanvas: '#FAF8F3',
    bgSurface: '#FFFFFF',
    bgSubtle: '#EFE9DD',
    textPrimary: '#1F242D',
    textMuted: '#59606D',
    borderHairline: 'rgba(31, 36, 45, 0.11)',
    brandPrimary: '#1D4ED8',
    brandAccent: '#D97706',
    brandOnPrimary: '#FFFFFF',
  },
  {
    id: 'assinie_azur',
    name: "Azur d'Assinie",
    description: 'Blanc minéral côtier, turquoise profond et corail chaleureux.',
    isDark: false,
    bgCanvas: '#F5FAFA',
    bgSurface: '#FFFFFF',
    bgSubtle: '#E5F2F2',
    textPrimary: '#102A2E',
    textMuted: '#446266',
    borderHairline: 'rgba(16, 42, 46, 0.11)',
    brandPrimary: '#0F766E',
    brandAccent: '#C2410C',
    brandOnPrimary: '#FFFFFF',
  },
  {
    id: 'grand_bassam',
    name: 'Patrimoine Grand-Bassam',
    description: 'Crème coloniale douce, brun cacao intense et cuivre ancien.',
    isDark: false,
    bgCanvas: '#FBF7F2',
    bgSurface: '#FFFFFF',
    bgSubtle: '#F3EAE0',
    textPrimary: '#271C15',
    textMuted: '#685549',
    borderHairline: 'rgba(39, 28, 21, 0.12)',
    brandPrimary: '#6B3410',
    brandAccent: '#B45309',
    brandOnPrimary: '#FFFFFF',
  },
  {
    id: 'prune_royale',
    name: 'Prune & Argent',
    description: 'Fond perle neutre, prune impériale sobre et gris ardoise.',
    isDark: false,
    bgCanvas: '#F9F8FB',
    bgSurface: '#FFFFFF',
    bgSubtle: '#EFEBF5',
    textPrimary: '#1E1926',
    textMuted: '#5B5468',
    borderHairline: 'rgba(30, 25, 38, 0.11)',
    brandPrimary: '#581C87',
    brandAccent: '#9D174D',
    brandOnPrimary: '#FFFFFF',
  },
  {
    id: 'obsidienne',
    name: 'Obsidienne & Or',
    description: 'Mode sombre nocturne, ardoise profonde et or ambré haute lisibilité.',
    isDark: true,
    bgCanvas: '#0F1115',
    bgSurface: '#171A21',
    bgSubtle: '#20242D',
    textPrimary: '#F5F3EE',
    textMuted: '#A8A29E',
    borderHairline: 'rgba(245, 243, 238, 0.12)',
    brandPrimary: '#D97706',
    brandAccent: '#F59E0B',
    brandOnPrimary: '#0F1115',
  },
  {
    id: 'lagune',
    name: "Nuit d'Abidjan",
    description: 'Mode sombre bleu nuit profond avec reflets émeraude lagunaire.',
    isDark: true,
    bgCanvas: '#0B132B',
    bgSurface: '#111C3A',
    bgSubtle: '#1B2A4E',
    textPrimary: '#F8FAFC',
    textMuted: '#94A3B8',
    borderHairline: 'rgba(248, 250, 252, 0.13)',
    brandPrimary: '#0D9488',
    brandAccent: '#38BDF8',
    brandOnPrimary: '#FFFFFF',
  },
  {
    id: 'foret_nocturne',
    name: 'Émeraude Nocturne',
    description: 'Mode sombre vert abysse, surfaces pin noir et menthe lumineuse.',
    isDark: true,
    bgCanvas: '#091510',
    bgSurface: '#102019',
    bgSubtle: '#172D24',
    textPrimary: '#ECFDF5',
    textMuted: '#9CA3AF',
    borderHairline: 'rgba(236, 253, 245, 0.13)',
    brandPrimary: '#10B981',
    brandAccent: '#F59E0B',
    brandOnPrimary: '#052E16',
  },
  {
    id: 'carbone_rubis',
    name: 'Carbone & Rubis',
    description: 'Mode sombre graphique graphite pur, accent rubis et argent vif.',
    isDark: true,
    bgCanvas: '#121214',
    bgSurface: '#1A1A1E',
    bgSubtle: '#242429',
    textPrimary: '#FAFAFA',
    textMuted: '#A1A1AA',
    borderHairline: 'rgba(250, 250, 250, 0.12)',
    brandPrimary: '#E11D48',
    brandAccent: '#FB923C',
    brandOnPrimary: '#FFFFFF',
  },
];

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  siteName: 'SavoirCI',
  tagline:
    "UP Archéologie · Département d'Anthropologie — Université Félix Houphouët-Boigny (UFHB) · Archives Ouvertes Internationales",
  contactEmail: 'direction@savoirci.org',
  defaultCountry: "Côte d'Ivoire",
  defaultCurrency: 'XOF',
  activeThemeId: 'eburnie',
  customPrimaryHex: '#0F5132',
  customAccentHex: '#C2590A',
  radiusMode: 'editorial',
  densityMode: 'balanced',
  requirePaymentForFullText: true,
  autoApproveDeposits: false,
  maintenanceMode: false,
  studentMonthlyPriceXof: 2500,
  researcherAnnualPriceXof: 15000,
  institutionAnnualPriceXof: 75000,
  enableOrangeMoney: true,
  enableMtnMomo: true,
  enableMoovMoney: true,
  enableWave: true,
  enableBankTransfer: true,
  enableBankCard: true,
  orangeMerchantNumber: '+225 07 08 42 19 00',
  mtnMerchantNumber: '+225 05 04 31 88 12',
  moovMerchantNumber: '+225 01 42 77 10 05',
  waveMerchantNumber: '+225 07 08 42 19 00',
  bankName: 'SGBCI / BICICI — Abidjan Plateau',
  bankIban: 'CI93 CI00 8011 1004 5892 3100 124',
  announcementBanner:
    "UP Archéologie · Département d'Anthropologie (UFHB Cocody) · Accès aux fichiers selon votre formule d'abonnement.",
  categories: [
    'Céramique',
    'Métallurgie',
    'Lithique',
    'Archéologie Subaquatique',
    'Patrimoine',
    'Bâti colonial',
    'Amas coquillés',
  ],
  updatedBy: 'system',
};

export const GENERATIONS_META: Record<
  GenerationKey,
  {
    label: string;
    eraName: string;
    summary: string;
    dominantTopics: string[];
    emergingOpportunities: string[];
  }
> = {
  '1990-1999': {
    label: '1990 – 1999',
    eraName: 'Génération des Pionniers & Ajustement Structurel',
    summary:
      "Travaux fondateurs sur les filières cacao-café, la dévaluation du franc CFA, le droit foncier rural ivoirien et les premières politiques de santé communautaire.",
    dominantTopics: [
      'Stabilisation des prix agricoles',
      'Droit foncier coutumier & Loi de 1998',
      'Urbanisation rapide d’Abidjan',
      'Médecine tropicale et paludisme',
    ],
    emergingOpportunities: [
      'Réévaluation longitudinale 30 ans après les lois foncières',
      'Numérisation et analyse comparative des archives dactylographiées',
    ],
  },
  '2000-2009': {
    label: '2000 – 2009',
    eraName: 'Génération Transition & Réforme LMD',
    summary:
      'Montée des télécommunications mobiles, intégration régionale UEMOA/CEDEAO, gouvernance post-crise et introduction du système Licence-Master-Doctorat.',
    dominantTopics: [
      'Droit des affaires OHADA',
      'Microfinance et inclusion rurale',
      'Télécoms et fracture numérique',
      'Biodiversité du Parc de Taï',
    ],
    emergingOpportunities: [
      'Bilan comparatif des réformes OHADA dans la zone UEMOA',
      'Impact des premières infrastructures fibre optique sur les PME',
    ],
  },
  '2010-2019': {
    label: '2010 – 2019',
    eraName: 'Génération Émergence & Mobile Money',
    summary:
      'Essor de la finance mobile en Côte d’Ivoire, grands chantiers d’infrastructures, agro-industrie de transformation et énergies renouvelables.',
    dominantTopics: [
      'Mobile Money et inclusion financière',
      'Transformation locale de l’anacarde et du cacao',
      'Infrastructures routières et ponts d’Abidjan',
      'Systèmes d’information hospitaliers',
    ],
    emergingOpportunities: [
      'Interopérabilité bancaire et fintechs UEMOA (Wave, Orange, MTN)',
      'Chaînes de valeur durables sans déforestation',
    ],
  },
  '2020-2026': {
    label: '2020 – 2026',
    eraName: 'Génération IA, Climat & Souveraineté Numérique',
    summary:
      'Intelligence artificielle appliquée à l’agriculture de précision, résilience climatique côtière, cybersécurité, fintech de nouvelle génération et santé numérique.',
    dominantTopics: [
      'IA & vision par ordinateur pour cultures tropicales',
      'Érosion côtière (Grand-Bassam, Assinie)',
      'Cybersécurité et protection des données UEMOA',
      'Télémédecine et e-santé rurale',
    ],
    emergingOpportunities: [
      'Modèles IA en langues nationales (Baoulé, Dioula, Bété)',
      'Hydrogène vert, mini-réseaux solaires et stockage batterie',
      'Traçabilité blockchain du cacao durable (normes EUDR)',
    ],
  },
};

export const COUNTRIES_LIST = [
  "Côte d'Ivoire",
  'Sénégal',
  'Cameroun',
  'Bénin',
  'Burkina Faso',
  'Mali',
  'Togo',
  'Niger',
  'Guinée',
  'Maroc',
  'Tunisie',
  'France',
  'Canada',
  'Belgique',
  'Suisse',
  'Autre pays',
];

export const CATEGORIES_LIST = [
  'Céramique',
  'Métallurgie',
  'Lithique',
  'Archéologie Subaquatique',
  'Patrimoine',
  'Bâti colonial',
  'Amas coquillés',
] as const;

export const DISCIPLINES_LIST: string[] = [...CATEGORIES_LIST];

export function formatAmount(amountXof: number, currency: CurrencyCode): string {
  if (currency === 'EUR') {
    const eur = Math.round((amountXof / 655.957) * 100) / 100;
    return `${eur.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
  }
  if (currency === 'USD') {
    const usd = Math.round((amountXof / 605) * 100) / 100;
    return `$${usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `${Math.round(amountXof).toLocaleString('fr-FR')} FCFA`;
}

export function getGenerationFromYear(year: number): GenerationKey {
  if (year <= 1999) return '1990-1999';
  if (year <= 2009) return '2000-2009';
  if (year <= 2019) return '2010-2019';
  return '2020-2026';
}
