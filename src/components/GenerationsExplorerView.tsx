import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Compass, RotateCcw } from 'lucide-react';
import { COUNTRIES_LIST, DISCIPLINES_LIST, GENERATIONS_META } from '../constants/themes';
import { AcademicLevel, GenerationKey, Thesis } from '../types';

interface GenerationsExplorerViewProps {
  theses: Thesis[];
  categoriesList?: string[];
  onOpenThesis: (thesis: Thesis) => void;
}

const TOPIC_IDEAS: Record<string, string[]> = {
  Céramique: [
    'Analyse pétrographique et provenance des argiles céramiques précoloniales en basse Côte d’Ivoire',
    'Évolution des décors à la roulette de fibre tressée entre le XVIe et le XIXe siècle',
    'Ethnoarchéologie des ateliers de potières contemporains et préservation des savoir-faire',
  ],
  Métallurgie: [
    'Archéométrie des scories de bas-fourneaux et paléosidérurgie du fer en zone de savane',
    'Analyses XRF des alliages cuivreux et poids à peser l’or akan dans les circuits anciens',
    'Impact environnemental et gestion forestière du charbonnage sidérurgique historique',
  ],
  Lithique: [
    'Schémas de débitage sur quartz et dolérite dans les terrasses fluviatiles d’Afrique de l’Ouest',
    'Tracéologie et fonction des armatures microlithiques de la transition forêt-savane',
    'Révision stratigraphique des industries paléolithiques et néolithiques en milieu forestier',
  ],
  'Archéologie Subaquatique': [
    'Cartographie par sonar latéral et magnétomètre des épaves et anciens mouillages côtiers',
    'Conservation in situ des canons, ancres et cargaisons céramiques en milieu marin tropical',
    'Application de la Convention UNESCO 2001 à la protection du littoral ouest-africain',
  ],
  Patrimoine: [
    'Numérisation 3D (photogrammétrie & CIDOC-CRM) des collections muséales et sites menacés',
    'Plans de gestion participatifs des bois sacrés et mosquées de style soudanais UNESCO',
    'Cadre juridique de protection du patrimoine archéologique face aux grands travaux',
  ],
  'Bâti colonial': [
    'Pathologie des maçonneries en briques anciennes et dessalement du bâti colonial littoral',
    'Relevé architectural et réemploi contemporain des édifices administratifs de Bingerville et du Plateau',
    'Stratégies d’adaptation des quartiers historiques coloniaux face à l’érosion côtière',
  ],
  'Amas coquillés': [
    'Datation radiocarbone 14C et sclérochronologie des bivalves des amas coquillés lagunaires',
    'Reconstitution des paléo-salinités et dynamiques halieutiques en lagune Ébrié',
    'Cartographie par drone et protection des îlots anthropiques coquilliers face à l’urbanisation',
  ],
};

export function GenerationsExplorerView({
  theses,
  categoriesList,
  onOpenThesis,
}: GenerationsExplorerViewProps) {
  const activeCategories = useMemo(
    () =>
      categoriesList && categoriesList.length > 0 ? categoriesList : [...DISCIPLINES_LIST],
    [categoriesList]
  );
  const [activeGen, setActiveGen] = useState<GenerationKey>('2020-2026');
  const [finderDiscipline, setFinderDiscipline] = useState(activeCategories[0] || DISCIPLINES_LIST[0]);
  const [finderCountry, setFinderCountry] = useState("Côte d'Ivoire");
  const [finderLevel, setFinderLevel] = useState<AcademicLevel>('Master');
  const [timelineImgErr, setTimelineImgErr] = useState(false);

  const thesesByGen = useMemo(() => {
    const map: Record<GenerationKey, Thesis[]> = {
      '1990-1999': [],
      '2000-2009': [],
      '2010-2019': [],
      '2020-2026': [],
    };
    theses.forEach((t) => {
      if (map[t.generation]) map[t.generation].push(t);
    });
    return map;
  }, [theses]);

  const matchingPrecedents = useMemo(() => {
    return theses.filter(
      (t) =>
        t.discipline === finderDiscipline ||
        t.country === finderCountry
    ).slice(0, 4);
  }, [theses, finderDiscipline, finderCountry]);

  const suggestedAngles =
    TOPIC_IDEAS[finderDiscipline] ||
    [
      `État de l’art et cartographie des travaux en ${finderDiscipline}`,
      `Analyse comparative et protocole de terrain appliqué à la thématique ${finderDiscipline}`,
      `Perspectives méthodologiques et valorisation patrimoniale de ${finderDiscipline}`,
    ];

  return (
    <div className="max-w-[1360px] mx-auto px-5 md:px-8 py-10 space-y-14">
      {/* Header & Editorial Visual */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-4">
          <p
            className="text-xs font-medium tracking-widest uppercase"
            style={{ color: 'var(--brand-accent)' }}
          >
            Observatoire Historique & Problématiques
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold leading-tight text-balance">
            Comprendre l’évolution des thèmes de recherche d’une génération à l’autre.
          </h1>
          <p className="text-base leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            Des manuscrits dactylographiés des années 1990 aux thèses augmentées par la science des
            données en 2026, comparez les problématiques étudiées pour positionner votre propre sujet
            avec pertinence.
          </p>
        </div>

        <div className="lg:col-span-6">
          <div
            className="h-full min-h-[260px] overflow-hidden border card-radius relative"
            style={{
              borderColor: 'var(--border-hairline)',
              backgroundColor: 'var(--bg-subtle)',
            }}
          >
            {!timelineImgErr ? (
              <img
                src={`${import.meta.env.BASE_URL}src/assets/images/generation_timeline_manuscripts_1796377411739.jpg`}
                alt="Évolution des mémoires universitaires de 1990 à 2026"
                referrerPolicy="no-referrer"
                onError={() => setTimelineImgErr(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-8">
                <BookOpen className="w-10 h-10" style={{ color: 'var(--brand-primary)' }} />
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 via-black/40 to-transparent text-white">
              <p className="text-xs font-serif italic">
                Fig. 2 — Continuité documentaire : du tapuscrit 1993 à l’analyse numérique contemporaine
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 4-Generation Timeline */}
      <section className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {(Object.keys(GENERATIONS_META) as GenerationKey[]).map((genKey, idx) => {
            const meta = GENERATIONS_META[genKey];
            const count = thesesByGen[genKey].length;
            const isSelected = activeGen === genKey;
            return (
              <button
                key={genKey}
                type="button"
                onClick={() => setActiveGen(genKey)}
                className="p-5 text-left border card-radius transition-all cursor-pointer space-y-2"
                style={{
                  backgroundColor: isSelected ? 'var(--bg-surface)' : 'var(--bg-subtle)',
                  borderColor: isSelected ? 'var(--brand-primary)' : 'var(--border-hairline)',
                }}
              >
                <div className="flex items-center justify-between text-xs font-mono-tabular">
                  <span style={{ color: isSelected ? 'var(--brand-primary)' : 'var(--text-muted)' }}>
                    0{idx + 1}. {meta.label}
                  </span>
                  <span style={{ color: 'var(--text-muted)' }}>{count} doc(s)</span>
                </div>
                <p className="font-display text-xl font-semibold leading-snug">{meta.eraName}</p>
              </button>
            );
          })}
        </div>

        {/* Selected Generation Deep View */}
        <div
          className="p-6 sm:p-8 border theme-surface card-radius grid grid-cols-1 lg:grid-cols-12 gap-8"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="lg:col-span-5 space-y-5">
            <div>
              <p className="text-xs font-mono-tabular uppercase tracking-wider" style={{ color: 'var(--brand-accent)' }}>
                Période {GENERATIONS_META[activeGen].label}
              </p>
              <h2 className="font-display text-3xl font-semibold mt-1">
                {GENERATIONS_META[activeGen].eraName}
              </h2>
            </div>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {GENERATIONS_META[activeGen].summary}
            </p>

            <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
              <p className="text-xs font-semibold uppercase tracking-wider">
                Thématiques dominantes de cette génération
              </p>
              <ul className="space-y-1.5 text-sm" style={{ color: 'var(--text-muted)' }}>
                {GENERATIONS_META[activeGen].dominantTopics.map((topic) => (
                  <li key={topic}>— {topic}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--brand-primary)' }}>
                Pistes de prolongation pour vos recherches actuelles
              </p>
              <ul className="space-y-1.5 text-sm" style={{ color: 'var(--text-primary)' }}>
                {GENERATIONS_META[activeGen].emergingOpportunities.map((opp) => (
                  <li key={opp}>— {opp}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <h3 className="font-display text-2xl font-semibold border-b pb-3" style={{ borderColor: 'var(--border-hairline)' }}>
              Travaux archivés pour la génération {GENERATIONS_META[activeGen].label}
            </h3>
            {thesesByGen[activeGen].length === 0 ? (
              <p className="text-sm py-8" style={{ color: 'var(--text-muted)' }}>
                Aucun document indexé pour cette période pour le moment. Soyez le premier à déposer
                une archive de cette génération.
              </p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                {thesesByGen[activeGen].map((thesis) => (
                  <div
                    key={thesis.id}
                    onClick={() => onOpenThesis(thesis)}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer group"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                        <span className="font-mono-tabular">{thesis.defenseYear}</span>
                        <span aria-hidden="true">·</span>
                        <span>{thesis.type}</span>
                        <span aria-hidden="true">·</span>
                        <span>{thesis.country}</span>
                      </div>
                      <h4 className="font-display text-xl font-semibold group-hover:underline">
                        {thesis.title}
                      </h4>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {thesis.authorName} · {thesis.university}
                      </p>
                    </div>
                    <span
                      className="inline-flex items-center gap-1 text-xs font-semibold shrink-0"
                      style={{ color: 'var(--brand-primary)' }}
                    >
                      Lire <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Interactive Theme Finder */}
      <section
        className="p-6 sm:p-10 border theme-surface card-radius space-y-8"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--brand-primary)' }}>
              <Compass className="w-4 h-4" />
              Orientation Académique
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold">
              Trouver votre thème de mémoire ou de thèse
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Sélectionnez votre catégorie, votre pays d’étude et votre niveau pour identifier des
              angles de recherche d’actualité reliés aux travaux existants dans la bibliothèque.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setFinderDiscipline(activeCategories[0] || DISCIPLINES_LIST[0]);
              setFinderCountry("Côte d'Ivoire");
              setFinderLevel('Master');
            }}
            className="px-3 py-1.5 text-xs font-medium border btn-radius inline-flex items-center gap-1.5 cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Réinitialiser
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Votre catégorie de recherche
            </span>
            <select
              value={finderDiscipline}
              onChange={(e) => setFinderDiscipline(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border btn-radius theme-canvas"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {activeCategories.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Contexte géographique ciblé
            </span>
            <select
              value={finderCountry}
              onChange={(e) => setFinderCountry(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border btn-radius theme-canvas"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {COUNTRIES_LIST.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Niveau visé
            </span>
            <select
              value={finderLevel}
              onChange={(e) => setFinderLevel(e.target.value as AcademicLevel)}
              className="w-full px-3 py-2.5 text-sm border btn-radius theme-canvas"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <option value="Licence">Mémoire de Licence</option>
              <option value="Master">Mémoire de Master</option>
              <option value="Doctorat">Thèse de Doctorat</option>
              <option value="Chercheur">Recherche Post-doctorale</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pt-4 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
          <div className="space-y-4">
            <h3 className="font-display text-2xl font-semibold">
              Axes recommandés ({finderLevel} · {finderCountry})
            </h3>
            <div className="space-y-3">
              {suggestedAngles.map((angle, i) => (
                <div
                  key={angle}
                  className="p-4 border btn-radius theme-canvas space-y-1"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <p className="text-xs font-mono-tabular" style={{ color: 'var(--brand-accent)' }}>
                    Piste 0{i + 1} · {finderDiscipline}
                  </p>
                  <p className="text-sm font-medium leading-relaxed">
                    {angle} — application au contexte de {finderCountry}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="font-display text-2xl font-semibold">
              Références proches à consulter en priorité
            </h3>
            <div className="space-y-3">
              {matchingPrecedents.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onOpenThesis(t)}
                  className="w-full text-left p-4 border btn-radius theme-canvas hover:opacity-90 cursor-pointer space-y-1"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                    <span className="font-mono-tabular">{t.defenseYear}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t.university}</span>
                  </div>
                  <p className="text-sm font-semibold">{t.title}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
