import type { DrStageKey } from "@/lib/dr-stages";

export type LesionCategoryId =
  | "microaneurysm"
  | "hemorrhage"
  | "hard_exudate"
  | "cotton_wool_spot"
  | "neovascularization";

export interface LesionCategory {
  id: LesionCategoryId;
  name: string;
  shortLabel: string;
  colorHex: string;
  tintBg: string;
  clinicalDepth: string;
  morphology: string;
  diagnosticSignificance: string;
}

export const LESION_CATEGORIES: LesionCategory[] = [
  {
    id: "microaneurysm",
    name: "Microaneurysms",
    shortLabel: "MA",
    colorHex: "#0891B2",
    tintBg: "#ECFEFF",
    clinicalDepth: "Inner nuclear layer capillary outpouchings",
    morphology:
      "Tiny, sharply demarcated deep-red dots (<125 µm), often clustering temporal to the macula.",
    diagnosticSignificance:
      "Earliest ophthalmoscopically visible lesion of diabetic retinopathy; sole lesion in Mild NPDR (Grade 1).",
  },
  {
    id: "hemorrhage",
    name: "Retinal Hemorrhages",
    shortLabel: "HEM",
    colorHex: "#E11D48",
    tintBg: "#FFF1F2",
    clinicalDepth: "Deep inner nuclear (dot/blot) or nerve fiber layer (flame)",
    morphology:
      "Dark-red blotches with irregular borders or radial flame streaks following nerve fiber bundles.",
    diagnosticSignificance:
      "Quadrant count and severity define Moderate vs. Severe NPDR under the ETDRS 4-2-1 rule.",
  },
  {
    id: "hard_exudate",
    name: "Hard Exudates",
    shortLabel: "HE",
    colorHex: "#D97706",
    tintBg: "#FFFBEB",
    clinicalDepth: "Outer plexiform layer extracellular lipid precipitates",
    morphology:
      "Bright yellow-white waxy specks with crisp margins, frequently forming circinate rings around leaking microaneurysms.",
    diagnosticSignificance:
      "Indicates chronic vascular hyperpermeability; macular involvement signals risk of Diabetic Macular Edema (DME).",
  },
  {
    id: "cotton_wool_spot",
    name: "Cotton Wool Spots",
    shortLabel: "CWS",
    colorHex: "#7C3AED",
    tintBg: "#F5F3FF",
    clinicalDepth: "Retinal nerve fiber layer axoplasmic stasis",
    morphology:
      "Fluffy, pale grey-white patches with feathered, indistinct edges obscuring underlying retinal vessels.",
    diagnosticSignificance:
      "Marks focal arteriolar occlusion and local retinal ischemia; suggests progression risk toward Severe NPDR.",
  },
  {
    id: "neovascularization",
    name: "Neovascularization",
    shortLabel: "NV",
    colorHex: "#BE123C",
    tintBg: "#FFE4E6",
    clinicalDepth: "Preretinal / optic disc surface (NVD or NVE)",
    morphology:
      "Fine, lacy, tortuous networks of fragile new vessels arising on the optic disc or along vascular arcades.",
    diagnosticSignificance:
      "Hallmark of Proliferative DR (Grade 4); carries urgent risk of vitreous hemorrhage and tractional detachment.",
  },
];

export const LESION_BY_ID: Record<LesionCategoryId, LesionCategory> = LESION_CATEGORIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<LesionCategoryId, LesionCategory>
);

export type TrainingStageId = 1 | 2 | 3;

export interface TrainingStageMeta {
  id: TrainingStageId;
  code: string;
  title: string;
  name: string;
  subtitle: string;
  focus: string[];
}

export const TRAINING_STAGES: TrainingStageMeta[] = [
  {
    id: 1,
    code: "LEVEL 1",
    title: "INTERN",
    name: "Level 1 — Intern",
    subtitle: "Healthy versus severe cases, basic abnormalities, and ICDR grading introduction",
    focus: [
      "Distinguish normal optic disc, fovea, and arcades from sight-threatening disease",
      "Recognize overt retinal abnormalities and proliferative neovascularization",
      "Build fluency across the 5-stage ICDR diabetic retinopathy grading scale",
    ],
  },
  {
    id: 2,
    code: "LEVEL 2",
    title: "RESIDENT",
    name: "Level 2 — Resident",
    subtitle: "Mild and moderate NPDR, subtle microaneurysms, hard exudates, and multi-lesion cases",
    focus: [
      "Detect subtle isolated microaneurysms and dot hemorrhages",
      "Differentiate Mild NPDR (Grade 1) from Moderate NPDR (Grade 2)",
      "Identify circinate hard exudates and macula-threatening lipid deposits",
    ],
  },
  {
    id: 3,
    code: "LEVEL 3",
    title: "RETINA SPECIALIST",
    name: "Level 3 — Retina Specialist",
    subtitle: "Severe NPDR, Proliferative DR, borderline findings, and complex interpretation",
    focus: [
      "Evaluate multi-quadrant hemorrhages, cotton wool spots, and ischemic markers",
      "Distinguish active proliferative NVD/NVE from panretinal photocoagulation (PRP)",
      "Reconcile human vs. AI Grad-CAM discrepancies on complex borderline scans",
    ],
  },
];

export interface ClinicalAnnotation {
  id: string;
  category: LesionCategoryId;
  /** Normalized coordinates [0..1] relative to full image width/height */
  x: number;
  y: number;
  /** Normalized radius relative to image width */
  r: number;
  anatomicalZone: string;
  description: string;
  provenance: "source_annotated" | "visual_reference_callout";
}

export interface CaseClinicalExplanation {
  visibleAbnormalities: string[];
  anatomicalLocations: string[];
  visualCharacteristics: string[];
  gradingRationale: string;
  nextTimeCue: string;
}

export interface TrainingCase {
  id: string;
  caseCode: string;
  title: string;
  stage: TrainingStageId;
  eyeSide: "OD" | "OS" | "Posterior Pole";
  fieldOfView: string;
  resolutionLabel: string;
  imagePath: string;
  allowInImageAnalysis: boolean;
  allowInBlindChallenge: boolean;
  groundTruthGrade: 0 | 1 | 2 | 3 | 4;
  groundTruthStageKey: DrStageKey;
  groundTruthLabel: string;
  groundTruthProvenance: "source_clinical_diagnosis" | "clinical_visual_classification";
  sourceCredit: string;
  license: string;
  sourceDescription: string;
  vignette: string;
  /** Non-spoiling guidance hints used by Dr. Aria prior to answer submission */
  preSubmissionHints: string[];
  isHealthyBaseline: boolean;
  annotations: ClinicalAnnotation[];
  clinicalExplanation: CaseClinicalExplanation;
}

/** Public view of a case when ?blind=true strips diagnosis spoilers prior to submission */
export interface BlindTrainingCase {
  id: string;
  caseCode: string;
  stage: TrainingStageId;
  eyeSide: "OD" | "OS" | "Posterior Pole";
  fieldOfView: string;
  resolutionLabel: string;
  imagePath: string;
  vignette: string;
  preSubmissionHints: string[];
  hasAnnotationsMetadata: boolean;
}

export function stripCaseSpoilers(c: TrainingCase): BlindTrainingCase {
  return {
    id: c.id,
    caseCode: c.caseCode,
    stage: c.stage,
    eyeSide: c.eyeSide,
    fieldOfView: c.fieldOfView,
    resolutionLabel: c.resolutionLabel,
    imagePath: c.imagePath,
    vignette: c.vignette,
    preSubmissionHints: c.preSubmissionHints,
    hasAnnotationsMetadata: c.annotations.length > 0,
  };
}

export const TRAINING_CASES: TrainingCase[] = [
  {
    id: "case-normal-os-01",
    caseCode: "DR-101",
    title: "Healthy Left Fundus Baseline",
    stage: 1,
    eyeSide: "OS",
    fieldOfView: "45° Macula-Centered",
    resolutionLabel: "1411 × 1411",
    imagePath: "/training-cases/normal-left-eye.jpg",
    allowInImageAnalysis: true,
    allowInBlindChallenge: true,
    groundTruthGrade: 0,
    groundTruthStageKey: "NO_DR",
    groundTruthLabel: "No Diabetic Retinopathy",
    groundTruthProvenance: "source_clinical_diagnosis",
    sourceCredit: "Wikimedia Commons · Normal Left Eye Fundus Archive",
    license: "CC0 1.0",
    sourceDescription:
      "Fundus photograph of a healthy left eye with no signs of retinal disease or diabetic pathology.",
    vignette:
      "Routine baseline screening photograph of the left eye. Inspect the optic disc margins, macula, and superior/inferior vascular arcades.",
    preSubmissionHints: [
      "Start at the nasal optic nerve head: assess margin sharpness and inspect whether any fine erratic vessels cross the disc edge.",
      "Switch to the Red-Free filter and inspect the temporal perifoveal zone at 2x magnification to check for tiny dark capillary dots.",
      "Do not confuse subtle physiological choroidal striping or peripapillary pigment rims with retinal pathology.",
    ],
    isHealthyBaseline: true,
    annotations: [],
    clinicalExplanation: {
      visibleAbnormalities: [
        "No microaneurysms, retinal hemorrhages, hard exudates, cotton wool spots, or neovascular fronds are present.",
      ],
      anatomicalLocations: [
        "Optic disc (left nasal aspect) shows sharp margins and normal physiological cup.",
        "Fovea and macula (central dark avascular zone) appear homogeneous and free of lipid deposition.",
      ],
      visualCharacteristics: [
        "Smooth arteriolar and venular caliber without beading, tortuosity, or vascular loops.",
        "Uniform orange-red retinal pigment epithelium background without focal hemorrhage or pale infarcts.",
      ],
      gradingRationale:
        "Absence of any diabetic microvascular abnormality classifies this scan as ICDR Grade 0 (No DR), indicating routine annual screening follow-up.",
      nextTimeCue:
        "Before declaring a scan normal, toggle Red-Free view and inspect the temporal macula at 2x magnification to rule out pinpoint microaneurysms.",
    },
  },
  {
    id: "case-normal-od-02",
    caseCode: "DR-102",
    title: "Healthy Right Fundus Baseline",
    stage: 1,
    eyeSide: "OD",
    fieldOfView: "45° Macula-Centered",
    resolutionLabel: "1411 × 1411",
    imagePath: "/training-cases/normal-right-eye.jpg",
    allowInImageAnalysis: true,
    allowInBlindChallenge: true,
    groundTruthGrade: 0,
    groundTruthStageKey: "NO_DR",
    groundTruthLabel: "No Diabetic Retinopathy",
    groundTruthProvenance: "source_clinical_diagnosis",
    sourceCredit: "Wikimedia Commons · Normal Right Eye Fundus Archive",
    license: "CC0 1.0",
    sourceDescription:
      "Fundus photograph of a healthy right eye showing normal retinal vasculature, optic nerve head, and macula.",
    vignette:
      "Contralateral right-eye screening capture. Confirm eye laterality and verify whether any early microvascular lesions are visible.",
    preSubmissionHints: [
      "Note that the optic disc sits on the right side of the frame (OD). Trace the temporal arcades smoothly toward the macula.",
      "Look closely at the thin dark crescent right on the temporal border of the optic disc—ask whether it is an anatomical scleral/pigment crescent vs. a hemorrhage.",
      "Check both superior and inferior quadrants at 2x zoom for isolated yellow flecks or red dot lesions.",
    ],
    isHealthyBaseline: true,
    annotations: [],
    clinicalExplanation: {
      visibleAbnormalities: [
        "Healthy retina with zero diabetic lesions across all four quadrants.",
      ],
      anatomicalLocations: [
        "Optic nerve head positioned nasally on the right side of the frame (OD).",
        "Central macula and perifoveal capillary arcade are clean and well-perfused.",
      ],
      visualCharacteristics: [
        "Crisp vessel borders with normal arteriovenous ratio and no venous caliber irregularity.",
        "Normal peripapillary crescent pigmentation along the temporal disc border (physiological variant, not pathology).",
      ],
      gradingRationale:
        "Normal anatomical structures without microaneurysms or exudation correspond to ICDR Grade 0 (No DR).",
      nextTimeCue:
        "Do not mistake normal peripapillary pigment crescents along the optic disc edge for retinal hemorrhages; hemorrhages sit away from the physiological scleral rim.",
    },
  },
  {
    id: "case-normal-nei-03",
    caseCode: "DR-103",
    title: "Normal Posterior Pole (NEI Reference)",
    stage: 1,
    eyeSide: "OS",
    fieldOfView: "45° Posterior Pole",
    resolutionLabel: "900 × 630",
    imagePath: "/training-cases/normal-nei-eda06.jpg",
    allowInImageAnalysis: false,
    allowInBlindChallenge: true,
    groundTruthGrade: 0,
    groundTruthStageKey: "NO_DR",
    groundTruthLabel: "No Diabetic Retinopathy",
    groundTruthProvenance: "source_clinical_diagnosis",
    sourceCredit: "National Eye Institute (NEI / NIH) · Ref# EDA06",
    license: "Public Domain",
    sourceDescription:
      "Normal human retina reference photograph from the National Eye Institute clinical image collection.",
    vignette:
      "Standard archival fundus photograph captured with slightly warm exposure. Assess vascular integrity and macular clarity.",
    preSubmissionHints: [
      "Warm illumination hue reflects camera exposure rather than retinal disease—look specifically for discrete focal lesions.",
      "Inspect the vascular branching order from the nasal disc margin toward the temporal periphery.",
      "Toggle Red-Free view to inspect vessel contrast independent of warm color balance.",
    ],
    isHealthyBaseline: true,
    annotations: [],
    clinicalExplanation: {
      visibleAbnormalities: ["No diabetic retinal lesions detected."],
      anatomicalLocations: [
        "Optic disc partially visible on nasal left margin; macula centered cleanly.",
      ],
      visualCharacteristics: [
        "Even choroidal background glow without yellow lipid flecks or dark intraretinal blood.",
        "Normal branching architecture of the superior and inferior temporal arcades.",
      ],
      gradingRationale:
        "Warm photographic color balance alone is not pathology; absence of vascular leakage or neovascularization confirms ICDR Grade 0 (No DR).",
      nextTimeCue:
        "Adjust mental baseline for camera exposure warmth—evaluate discrete lesion morphology rather than overall fundus hue.",
    },
  },
  {
    id: "case-pdr-nvd-04",
    caseCode: "DR-104",
    title: "Optic Disc Neovascularization (NVD)",
    stage: 1,
    eyeSide: "Posterior Pole",
    fieldOfView: "30° Disc-Centered",
    resolutionLabel: "1000 × 655",
    imagePath: "/training-cases/pdr-proliferative-eda01.jpg",
    allowInImageAnalysis: true,
    allowInBlindChallenge: true,
    groundTruthGrade: 4,
    groundTruthStageKey: "PROLIFERATIVE",
    groundTruthLabel: "Proliferative DR",
    groundTruthProvenance: "source_clinical_diagnosis",
    sourceCredit: "National Eye Institute (NEI / NIH) · Ref# EDA01",
    license: "Public Domain",
    sourceDescription:
      "Proliferative diabetic retinopathy showing abnormal new blood vessels and fibrous proliferation over the optic disc.",
    vignette:
      "Disc-centered fundus view from a patient with longstanding diabetes. Inspect the optic nerve head and adjacent peripapillary retina.",
    preSubmissionHints: [
      "Zoom into the central optic nerve head: compare the density and branching behavior of vessels there against a normal disc.",
      "Scan the superior and inferonasal peripapillary zones for pale, fluffy superficial patches obscuring retinal texture.",
      "Determine whether any vessels form fine, tangled preretinal loops crossing the disc rim.",
    ],
    isHealthyBaseline: false,
    annotations: [
      {
        id: "ann-eda01-nvd",
        category: "neovascularization",
        x: 0.49,
        y: 0.50,
        r: 0.16,
        anatomicalZone: "Optic Disc (NVD)",
        description:
          "Dense arborizing network of fine, tortuous neovascular fronds proliferating across and beyond the optic nerve head.",
        provenance: "visual_reference_callout",
      },
      {
        id: "ann-eda01-cws-sup",
        category: "cotton_wool_spot",
        x: 0.42,
        y: 0.25,
        r: 0.055,
        anatomicalZone: "Superior Peripapillary Retina",
        description:
          "Pale, ill-defined cotton wool spot indicating localized nerve fiber layer ischemia.",
        provenance: "visual_reference_callout",
      },
      {
        id: "ann-eda01-cws-inf",
        category: "cotton_wool_spot",
        x: 0.30,
        y: 0.78,
        r: 0.065,
        anatomicalZone: "Inferonasal Quadrant",
        description:
          "Prominent white fluffy nerve fiber layer infarct adjacent to dilated vessels.",
        provenance: "visual_reference_callout",
      },
      {
        id: "ann-eda01-hem",
        category: "hemorrhage",
        x: 0.67,
        y: 0.68,
        r: 0.075,
        anatomicalZone: "Inferotemporal Peripapillary Zone",
        description:
          "Scattered deep-red intraretinal blot hemorrhages alongside ischemic retina.",
        provenance: "visual_reference_callout",
      },
    ],
    clinicalExplanation: {
      visibleAbnormalities: [
        "Florid neovascularization of the disc (NVD) forming a tangled vascular net.",
        "Multiple cotton wool spots (nerve fiber layer infarcts) and peripapillary hemorrhages.",
      ],
      anatomicalLocations: [
        "Centered over the optic nerve head with extension along major vascular arcades.",
        "Cotton wool spots located superiorly and inferonasally around the disc.",
      ],
      visualCharacteristics: [
        "Abnormal vessels are markedly finer, more tortuous, and branch erratically compared with normal retinal arterioles.",
        "Pale whitish nerve fiber layer patches have soft, feathered margins indicating severe capillary non-perfusion.",
      ],
      gradingRationale:
        "Any definitive neovascularization of the disc (NVD) or elsewhere immediately establishes ICDR Grade 4 (Proliferative DR), warranting urgent ophthalmic referral.",
      nextTimeCue:
        "Always trace the optic disc rim closely: normal vessels emerge cleanly from the central cup and taper smoothly; lacy loops crossing the disc margin indicate NVD.",
    },
  },
  {
    id: "case-mild-npdr-05",
    caseCode: "DR-201",
    title: "Early Background NPDR",
    stage: 2,
    eyeSide: "OS",
    fieldOfView: "45° Posterior Pole",
    resolutionLabel: "900 × 600",
    imagePath: "/training-cases/npdr-background-eda03.jpg",
    allowInImageAnalysis: true,
    allowInBlindChallenge: true,
    groundTruthGrade: 1,
    groundTruthStageKey: "MILD",
    groundTruthLabel: "Mild NPDR",
    groundTruthProvenance: "source_clinical_diagnosis",
    sourceCredit: "National Eye Institute (NEI / NIH) · Ref# EDA03",
    license: "Public Domain",
    sourceDescription:
      "Early non-proliferative (background) diabetic retinopathy with subtle scattered microaneurysms and small dot-blot hemorrhages.",
    vignette:
      "Early screening examination in a patient with Type 2 diabetes. Examine the superior arcade and temporal macula carefully at high zoom.",
    preSubmissionHints: [
      "This case is subtle at 1x magnification. Zoom to 2.5x and enable Red-Free mode to accentuate pinpoint hemoglobin dots.",
      "Examine the superotemporal vascular arcade and temporal macula—check if any yellow lipid exudates or white cotton wool spots accompany the red dots.",
      "Ask whether the findings represent isolated early capillary lesions versus moderate multi-lesion vascular leakage.",
    ],
    isHealthyBaseline: false,
    annotations: [
      {
        id: "ann-eda03-ma-1",
        category: "microaneurysm",
        x: 0.32,
        y: 0.33,
        r: 0.055,
        anatomicalZone: "Superonasal Macular Region",
        description:
          "Discrete red capillary microaneurysm / pinpoint dot lesion adjacent to the superior arcade.",
        provenance: "visual_reference_callout",
      },
      {
        id: "ann-eda03-ma-2",
        category: "microaneurysm",
        x: 0.61,
        y: 0.42,
        r: 0.06,
        anatomicalZone: "Superotemporal Macula",
        description:
          "Cluster of faint pinpoint red microaneurysms near fine terminal capillaries.",
        provenance: "visual_reference_callout",
      },
      {
        id: "ann-eda03-hem-1",
        category: "hemorrhage",
        x: 0.69,
        y: 0.45,
        r: 0.055,
        anatomicalZone: "Temporal Mid-Periphery",
        description:
          "Small isolated dot-blot intraretinal hemorrhage without associated exudates.",
        provenance: "visual_reference_callout",
      },
    ],
    clinicalExplanation: {
      visibleAbnormalities: [
        "Sparse, discrete microaneurysms and minimal pinpoint dot lesions.",
        "No hard exudates, cotton wool spots, venous beading, or neovascularization.",
      ],
      anatomicalLocations: [
        "Scattered subtly along the superotemporal arcade and temporal to the macula.",
      ],
      visualCharacteristics: [
        "Pinpoint round red foci (<125 µm) that sit adjacent to small capillary branches without lipid rings.",
      ],
      gradingRationale:
        "Limited microaneurysms without extensive hemorrhages, exudates, or ischemic signs correspond to ICDR Grade 1 (Mild NPDR), managed with metabolic optimization and 9–12 month monitoring.",
      nextTimeCue:
        "Use 2.5x zoom plus the Red-Free filter—microaneurysms pop out as crisp dark pinpoints against a lighter green-channel retina.",
    },
  },
  {
    id: "case-mod-exudates-06",
    caseCode: "DR-202",
    title: "Macular Hard Exudates & Microaneurysms",
    stage: 2,
    eyeSide: "OS",
    fieldOfView: "45° Macula-Centered",
    resolutionLabel: "1009 × 857",
    imagePath: "/training-cases/dr-exudates-ma.png",
    allowInImageAnalysis: true,
    allowInBlindChallenge: true,
    groundTruthGrade: 2,
    groundTruthStageKey: "MODERATE",
    groundTruthLabel: "Moderate NPDR",
    groundTruthProvenance: "source_clinical_diagnosis",
    sourceCredit: "Wikimedia Commons · Clinical DR Atlas (CC BY 4.0)",
    license: "CC BY 4.0",
    sourceDescription:
      "Fundus photograph displaying hard exudates (scattered yellowish dots), microaneurysms, and small intraretinal hemorrhages.",
    vignette:
      "Macula-centered photograph of the left eye. Identify the yellow-white deposits and adjacent vascular lesions.",
    preSubmissionHints: [
      "Examine the region superotemporal to the fovea: note the cluster of sharp-edged bright yellow specks.",
      "Look closely around and inferior to that yellow cluster for small red capillary dots (microaneurysms / dot hemorrhages).",
      "Check whether the overall quadrant burden satisfies Severe NPDR (4-2-1 rule) or stays below it.",
    ],
    isHealthyBaseline: false,
    annotations: [
      {
        id: "ann-dr06-he-1",
        category: "hard_exudate",
        x: 0.61,
        y: 0.35,
        r: 0.075,
        anatomicalZone: "Superotemporal Macula",
        description:
          "Cluster of sharp-margined yellow-white waxy hard exudates indicating focal lipoprotein leakage.",
        provenance: "visual_reference_callout",
      },
      {
        id: "ann-dr06-he-2",
        category: "hard_exudate",
        x: 0.82,
        y: 0.27,
        r: 0.055,
        anatomicalZone: "Superotemporal Arcade",
        description:
          "Secondary focal cluster of hard exudates along distal macular tributaries.",
        provenance: "visual_reference_callout",
      },
      {
        id: "ann-dr06-hem-1",
        category: "hemorrhage",
        x: 0.74,
        y: 0.35,
        r: 0.045,
        anatomicalZone: "Temporal Macula",
        description:
          "Small intraretinal dot hemorrhage near the leaking vascular cluster.",
        provenance: "visual_reference_callout",
      },
      {
        id: "ann-dr06-ma-1",
        category: "microaneurysm",
        x: 0.56,
        y: 0.70,
        r: 0.045,
        anatomicalZone: "Inferior Macula",
        description: "Discrete red microaneurysm inferior to the foveal center.",
        provenance: "visual_reference_callout",
      },
    ],
    clinicalExplanation: {
      visibleAbnormalities: [
        "Focal clusters of hard exudates superotemporal to the fovea.",
        "Scattered microaneurysms and small dot hemorrhages.",
      ],
      anatomicalLocations: [
        "Concentrated within the superotemporal macular quadrant, approaching the superior foveal margin.",
      ],
      visualCharacteristics: [
        "Hard exudates appear bright yellow, sharply demarcated, and clustered rather than fluffy.",
        "Accompanying red dot lesions lie inside the exudate zone, marking the source of vascular leakage.",
      ],
      gradingRationale:
        "Presence of hard exudates alongside microaneurysms and dot hemorrhages exceeds Mild NPDR (more than microaneurysms alone) yet lacks 4-2-1 severity criteria, placing this at ICDR Grade 2 (Moderate NPDR).",
      nextTimeCue:
        "Whenever you spot a cluster of yellow hard exudates, inspect the center of the cluster—you will frequently locate the leaking microaneurysm driving it.",
    },
  },
  {
    id: "case-mod-dme-07",
    caseCode: "DR-203",
    title: "Circinate Hard Exudates (Macular Edema)",
    stage: 2,
    eyeSide: "OS",
    fieldOfView: "45° Macula-Centered",
    resolutionLabel: "1228 × 752",
    imagePath: "/training-cases/dr-dme-nei.jpg",
    allowInImageAnalysis: true,
    allowInBlindChallenge: true,
    groundTruthGrade: 2,
    groundTruthStageKey: "MODERATE",
    groundTruthLabel: "Moderate NPDR",
    groundTruthProvenance: "clinical_visual_classification",
    sourceCredit: "National Eye Institute (NEI / NIH) · Diabetic Macular Edema",
    license: "Public Domain",
    sourceDescription:
      "Clinical NEI photograph demonstrating diabetic macular edema with a prominent circinate ring of hard exudates surrounding the macula.",
    vignette:
      "Patient reports mild central blurriness. Inspect the macular region and note the spatial distribution of bright deposits.",
    preSubmissionHints: [
      "Observe the ring-like arrangement around the macula: check whether the bright yellow edges are crisp/waxy or soft/feathered.",
      "Examine the temporal periphery beyond the ring for dot hemorrhages, and check the nasal optic disc margin for neovascularization.",
      "Evaluate whether this represents exudative Moderate NPDR (with DME) vs. 4-quadrant Severe NPDR.",
    ],
    isHealthyBaseline: false,
    annotations: [
      {
        id: "ann-dme-he-sup",
        category: "hard_exudate",
        x: 0.61,
        y: 0.34,
        r: 0.09,
        anatomicalZone: "Superior Perifoveal Ring",
        description:
          "Dense arc of bright yellow waxy hard exudates forming the superior border of a circinate ring.",
        provenance: "visual_reference_callout",
      },
      {
        id: "ann-dme-he-temp",
        category: "hard_exudate",
        x: 0.73,
        y: 0.45,
        r: 0.08,
        anatomicalZone: "Temporal Macula",
        description:
          "Confluent lipid deposits extending along the temporal macular border.",
        provenance: "visual_reference_callout",
      },
      {
        id: "ann-dme-he-inf",
        category: "hard_exudate",
        x: 0.54,
        y: 0.67,
        r: 0.11,
        anatomicalZone: "Inferior Macular Ring",
        description:
          "Thickened plaques of hard exudates completing the circinate pattern inferiorly.",
        provenance: "visual_reference_callout",
      },
      {
        id: "ann-dme-hem",
        category: "hemorrhage",
        x: 0.84,
        y: 0.43,
        r: 0.055,
        anatomicalZone: "Temporal Arcade",
        description: "Small retinal hemorrhages adjacent to the exudate ring.",
        provenance: "visual_reference_callout",
      },
    ],
    clinicalExplanation: {
      visibleAbnormalities: [
        "Prominent circinate ring of confluent hard exudates encircling the macula.",
        "Associated small temporal intraretinal hemorrhages.",
      ],
      anatomicalLocations: [
        "Perifoveal and temporal macular region, threatening central visual acuity.",
      ],
      visualCharacteristics: [
        "Waxy, crisp-edged golden-yellow lipoprotein deposits arranged in a classic ring pattern around chronic vascular leakage.",
      ],
      gradingRationale:
        "Extensive macular hard exudates with retinal hemorrhages satisfy ICDR Grade 2 (Moderate NPDR) with clinically significant Diabetic Macular Edema (DME) risk—requiring prompt ophthalmologist evaluation (OCT confirmation) even without severe 4-2-1 findings.",
      nextTimeCue:
        "Remember that Diabetic Macular Edema (DME) can co-exist with Moderate NPDR; exudates within 1 disc diameter of the fovea always trigger referable status.",
    },
  },
  {
    id: "case-severe-npdr-08",
    caseCode: "DR-301",
    title: "Multi-Quadrant Hemorrhages, Exudates & CWS",
    stage: 3,
    eyeSide: "OS",
    fieldOfView: "45° Macula-Centered",
    resolutionLabel: "2124 × 2056",
    imagePath: "/training-cases/dr-severe-multilesion.jpg",
    allowInImageAnalysis: true,
    allowInBlindChallenge: true,
    groundTruthGrade: 3,
    groundTruthStageKey: "SEVERE",
    groundTruthLabel: "Severe NPDR",
    groundTruthProvenance: "clinical_visual_classification",
    sourceCredit: "Wikimedia Commons · Clinical Fundus Archive (CC BY-SA 4.0)",
    license: "CC BY-SA 4.0",
    sourceDescription:
      "High-resolution fundus photograph showing numerous retinal hemorrhages, hard exudates, cotton wool spots, microvascular anomalies, and scattered laser spots.",
    vignette:
      "High-resolution scan of a patient with poor glycemic control. Systematically examine all four quadrants, the macula, and the inferior periphery.",
    preSubmissionHints: [
      "Compare the bright yellow lesions near the superior macula with the pale white fluffy patches near the inferior boundary—notice how they represent two distinct lesion classes.",
      "Count hemorrhage density across the central macula, temporal mid-periphery, and inferior arcade.",
      "Inspect the nasal optic disc closely to determine whether active disc neovascularization is present or absent.",
    ],
    isHealthyBaseline: false,
    annotations: [
      {
        id: "ann-sev-he",
        category: "hard_exudate",
        x: 0.47,
        y: 0.34,
        r: 0.08,
        anatomicalZone: "Superior Macular Arcade",
        description:
          "Dense confluent yellow hard exudate plaque superior to the macula.",
        provenance: "visual_reference_callout",
      },
      {
        id: "ann-sev-hem-mac",
        category: "hemorrhage",
        x: 0.48,
        y: 0.54,
        r: 0.065,
        anatomicalZone: "Central Macula",
        description:
          "Clustered dark-red blot hemorrhages within the central macula accompanied by perifoveal exudates.",
        provenance: "visual_reference_callout",
      },
      {
        id: "ann-sev-hem-temp",
        category: "hemorrhage",
        x: 0.72,
        y: 0.53,
        r: 0.095,
        anatomicalZone: "Temporal Mid-Periphery",
        description:
          "Numerous multi-sized dot and blot hemorrhages extending across the temporal quadrant.",
        provenance: "visual_reference_callout",
      },
      {
        id: "ann-sev-hem-inf",
        category: "hemorrhage",
        x: 0.55,
        y: 0.74,
        r: 0.075,
        anatomicalZone: "Inferior Vascular Arcade",
        description:
          "Flame-shaped and blot intraretinal hemorrhages along the inferior arcade.",
        provenance: "visual_reference_callout",
      },
      {
        id: "ann-sev-cws",
        category: "cotton_wool_spot",
        x: 0.70,
        y: 0.86,
        r: 0.065,
        anatomicalZone: "Inferotemporal Periphery",
        description:
          "Fluffy pale cotton wool spots indicating significant focal nerve fiber layer ischemia.",
        provenance: "visual_reference_callout",
      },
    ],
    clinicalExplanation: {
      visibleAbnormalities: [
        "Widespread dot, blot, and flame-shaped retinal hemorrhages across quadrants.",
        "Confluent macular and superotemporal hard exudates.",
        "Multiple cotton wool spots (nerve fiber layer infarcts) inferiorly and superotemporally.",
      ],
      anatomicalLocations: [
        "Diffuse involvement of central macula, temporal mid-periphery, and superior/inferior vascular arcades.",
      ],
      visualCharacteristics: [
        "Clear textural contrast between sharp waxy yellow hard exudates (superior macula) and soft feathered pale cotton wool spots (inferior periphery).",
        "Dense clustering of deep-red intraretinal hemorrhages indicating severe microvascular breakdown.",
      ],
      gradingRationale:
        "Extensive multi-quadrant hemorrhages combined with ischemic cotton wool spots and macular exudation without overt disc/preretinal neovascularization align with ICDR Grade 3 (Severe NPDR) — high short-term risk of progression to PDR.",
      nextTimeCue:
        "Compare the hard exudates near the center with the inferior cotton wool spots: sharp waxy yellow borders = lipid exudates; soft white feathered clouds = ischemic nerve fiber infarcts.",
    },
  },
  {
    id: "case-focal-laser-09",
    caseCode: "DR-302",
    title: "Treated Macular Edema & Residual Exudates",
    stage: 3,
    eyeSide: "OS",
    fieldOfView: "45° Posterior Pole",
    resolutionLabel: "948 × 644",
    imagePath: "/training-cases/dr-focal-laser-eda10.jpg",
    allowInImageAnalysis: true,
    allowInBlindChallenge: true,
    groundTruthGrade: 2,
    groundTruthStageKey: "MODERATE",
    groundTruthLabel: "Moderate NPDR",
    groundTruthProvenance: "clinical_visual_classification",
    sourceCredit: "National Eye Institute (NEI / NIH) · Ref# EDA10",
    license: "Public Domain",
    sourceDescription:
      "Fundus photograph showing focal laser photocoagulation burns alongside prominent circinate hard exudates around the macula.",
    vignette:
      "Follow-up examination of a patient with prior ophthalmic intervention. Differentiate photocoagulation marks from active diabetic lesions.",
    preSubmissionHints: [
      "Notice the muted circular subretinal spots on the far temporal edge—distinguish iatrogenic focal laser marks from bright, jagged waxy hard exudates.",
      "Examine the optic disc on the left and the four quadrants to judge whether 4-2-1 severe NPDR or neovascularization is present.",
    ],
    isHealthyBaseline: false,
    annotations: [
      {
        id: "ann-eda10-he-1",
        category: "hard_exudate",
        x: 0.69,
        y: 0.40,
        r: 0.14,
        anatomicalZone: "Superotemporal Macular Ring",
        description:
          "Dense, glistening bright-yellow hard exudate clusters arranged in a horseshoe around focal laser spots.",
        provenance: "visual_reference_callout",
      },
      {
        id: "ann-eda10-he-2",
        category: "hard_exudate",
        x: 0.59,
        y: 0.58,
        r: 0.085,
        anatomicalZone: "Inferior Foveal Border",
        description:
          "Confluent perifoveal hard exudate band encroaching on the central macula.",
        provenance: "visual_reference_callout",
      },
      {
        id: "ann-eda10-hem",
        category: "hemorrhage",
        x: 0.74,
        y: 0.73,
        r: 0.045,
        anatomicalZone: "Inferotemporal Retina",
        description:
          "Isolated dark-red intraretinal blot hemorrhage inferior to the treated zone.",
        provenance: "visual_reference_callout",
      },
    ],
    clinicalExplanation: {
      visibleAbnormalities: [
        "Extensive circinate hard exudates around the temporal macula.",
        "Rounded, muted pale-yellow focal laser photocoagulation burns temporal to the macula.",
        "Scattered residual intraretinal blot hemorrhage.",
      ],
      anatomicalLocations: [
        "Temporal macula and perifoveal zone; optic disc appears clear of neovascularization.",
      ],
      visualCharacteristics: [
        "Focal laser burns appear as faint circular, slightly blurred subretinal spots compared with the sharp, refractile yellow edges of hard exudates.",
      ],
      gradingRationale:
        "No neovascular fronds or 4-2-1 severe non-proliferative hemorrhages are visible; active macular exudation corresponds to Moderate NPDR (Grade 2) with treated DME — an important borderline differentiation test.",
      nextTimeCue:
        "Learn to separate iatrogenic laser spots (uniform round subretinal spots in patterns) from active hard exudates (bright, jagged waxy clusters) and cotton wool spots.",
    },
  },
  {
    id: "case-prp-pdr-10",
    caseCode: "DR-303",
    title: "Panretinal Photocoagulation in PDR",
    stage: 3,
    eyeSide: "OS",
    fieldOfView: "45° Posterior Pole",
    resolutionLabel: "975 × 621",
    imagePath: "/training-cases/pdr-scatter-laser-eda09.jpg",
    allowInImageAnalysis: true,
    allowInBlindChallenge: true,
    groundTruthGrade: 4,
    groundTruthStageKey: "PROLIFERATIVE",
    groundTruthLabel: "Proliferative DR",
    groundTruthProvenance: "source_clinical_diagnosis",
    sourceCredit: "National Eye Institute (NEI / NIH) · Ref# EDA09",
    license: "Public Domain",
    sourceDescription:
      "Fundus photograph showing scatter (panretinal) laser photocoagulation surgery in proliferative diabetic retinopathy with extensive posterior pole hemorrhages.",
    vignette:
      "Patient with prior retinal laser treatment presenting for surveillance. Inspect both the posterior pole and the surrounding mid-periphery.",
    preSubmissionHints: [
      "Look at the uniform circular chorioretinal scars encircling the entire mid-periphery outside the vascular arcades—what clinical stage prompts 360° scatter PRP?",
      "Also zoom into the optic disc margin and posterior pole to identify persistent hemorrhages and fine peripapillary vessels.",
    ],
    isHealthyBaseline: false,
    annotations: [
      {
        id: "ann-eda09-hem-1",
        category: "hemorrhage",
        x: 0.56,
        y: 0.46,
        r: 0.14,
        anatomicalZone: "Superior & Central Macula",
        description:
          "Multiple clustered intraretinal hemorrhages and microvascular abnormalities inside the laser-spared posterior pole.",
        provenance: "visual_reference_callout",
      },
      {
        id: "ann-eda09-hem-2",
        category: "hemorrhage",
        x: 0.50,
        y: 0.69,
        r: 0.085,
        anatomicalZone: "Inferior Vascular Arcade",
        description:
          "Persistent dot-blot hemorrhages and tortuous venules along the inferior arcade.",
        provenance: "visual_reference_callout",
      },
      {
        id: "ann-eda09-nv",
        category: "neovascularization",
        x: 0.28,
        y: 0.52,
        r: 0.08,
        anatomicalZone: "Optic Disc / Peripapillary Margin",
        description:
          "Fine peripapillary vascular loops at the disc margin in a patient undergoing panretinal photocoagulation for PDR.",
        provenance: "visual_reference_callout",
      },
    ],
    clinicalExplanation: {
      visibleAbnormalities: [
        "Grid-like array of circular chorioretinal laser scars sparing the macula (panretinal photocoagulation / PRP).",
        "Dense posterior pole intraretinal hemorrhages and dilated tortuous retinal veins.",
      ],
      anatomicalLocations: [
        "PRP burns cover 360° of the mid-periphery outside the temporal vascular arcades.",
        "Hemorrhages and microvascular tortuosity concentrated in the macular region.",
      ],
      visualCharacteristics: [
        "PRP laser burns are evenly spaced, round, pale-yellow to atrophic chorioretinal lesions encircling the posterior pole.",
      ],
      gradingRationale:
        "Panretinal photocoagulation is the definitive laser therapy for Proliferative DR (Grade 4). Recognizing PRP scars prevents misclassifying treated PDR as Severe NPDR.",
      nextTimeCue:
        "When you observe hundreds of evenly spaced round burns outside the vascular arcades, immediately recognize prior PRP for Proliferative DR and inspect the disc for regressed vs. active neovascularization.",
    },
  },
];

export interface EyeAnatomyStructure {
  id: "retina" | "macula" | "fovea" | "optic_nerve" | "lens" | "vitreous";
  name: string;
  physiologicalRole: string;
  drImplication: string;
}

export const EYE_ANATOMY_STRUCTURES: EyeAnatomyStructure[] = [
  {
    id: "retina",
    name: "Retina",
    physiologicalRole:
      "Multi-layered neurosensory tissue lining the posterior globe that converts focused photons into neural electrical signals.",
    drImplication:
      "Primary target of diabetic microvascular injury: capillary pericyte loss drives microaneurysms, vascular leakage (edema/exudates), non-perfusion (CWS), and hypoxia-induced neovascularization.",
  },
  {
    id: "macula",
    name: "Macula",
    physiologicalRole:
      "Central ~5.5 mm region of the posterior retina specialized for high-acuity color and reading vision.",
    drImplication:
      "Fluid and lipoprotein accumulation here causes Diabetic Macular Edema (DME)—the single most frequent cause of moderate vision loss across all stages of diabetic retinopathy.",
  },
  {
    id: "fovea",
    name: "Fovea",
    physiologicalRole:
      "Central ~1.5 mm avascular depression within the macula containing dense cone photoreceptors for 20/20 visual acuity.",
    drImplication:
      "Hard exudates or capillary non-perfusion encroaching within 500 µm of the foveal center threaten permanent central vision loss and mandate urgent anti-VEGF or OCT evaluation.",
  },
  {
    id: "optic_nerve",
    name: "Optic Nerve",
    physiologicalRole:
      "Conduit of ~1.2 million retinal ganglion cell axons exiting the posterior globe through the lamina cribrosa toward the visual cortex.",
    drImplication:
      "Common site for Neovascularization of the Disc (NVD)—fragile preretinal vessels proliferating over the optic nerve head that define high-risk Proliferative DR.",
  },
  {
    id: "lens",
    name: "Lens",
    physiologicalRole:
      "Transparent, biconvex crystalline structure behind the iris that dynamically refracts and focuses incoming light onto the retina.",
    drImplication:
      "Chronic hyperglycemia accelerates osmotic lens swelling and diabetic cataract formation, which can degrade fundus image clarity during retinal screening.",
  },
  {
    id: "vitreous",
    name: "Vitreous",
    physiologicalRole:
      "Clear, avascular gel matrix (99% water + collagen/hyaluronan) filling the posterior chamber and maintaining globe contour and retinal apposition.",
    drImplication:
      "Fragile PDR neovascular fronds adhere to the posterior vitreous cortex; vitreous traction tears these vessels, causing acute vitreous hemorrhage and tractional retinal detachment.",
  },
];

export interface LearningTopic {
  id: string;
  order: number;
  title: string;
  category: string;
  readTime: string;
  summary: string;
  keyPoints: string[];
  clinicalPearl: string;
  imagePath: string;
  imageCaption: string;
  imageCredit: string;
  showEyeDiagram?: boolean;
  showRetinalDepthDiagram?: boolean;
  interactivePins?: {
    id: string;
    label: string;
    detail: string;
    x: number;
    y: number;
    colorHex: string;
  }[];
  comparisonTable?: {
    grade: string;
    diagnosis: string;
    criteria: string;
    management: string;
  }[];
}

export const LEARNING_TOPICS: LearningTopic[] = [
  {
    id: "intro-dr",
    order: 1,
    title: "Introduction to Diabetic Retinopathy",
    category: "Pathophysiology",
    readTime: "3 min",
    summary:
      "Diabetic retinopathy is a progressive microvascular complication of chronic hyperglycemia. Pericyte loss and basement membrane thickening weaken retinal capillaries, driving a sequential cascade from vascular leakage to retinal ischemia and pathological neovascularization.",
    keyPoints: [
      "Early microvascular damage causes saccular capillary outpouchings (microaneurysms) and breakdown of the inner blood-retinal barrier.",
      "Fluid and lipoprotein extravasation produce retinal edema and waxy yellow hard exudates.",
      "Progressive capillary closure induces retinal hypoxia, triggering VEGF upregulation and fragile new vessel growth (PDR).",
      "Routine dilated or digital fundus screening detects sight-threatening disease long before visual symptoms occur.",
    ],
    clinicalPearl:
      "Patients with severe NPDR or early PDR frequently preserve 20/20 visual acuity until macular edema or vitreous hemorrhage develops—making proactive screening critical.",
    imagePath: "/training-cases/dr-severe-multilesion.jpg",
    imageCaption:
      "Pathological progression snapshot: concurrent hemorrhages, hard exudates, and cotton wool spots on a 45° fundus image.",
    imageCredit: "Wikimedia Commons (CC BY-SA 4.0)",
  },
  {
    id: "anatomy-eye",
    order: 2,
    title: "Anatomy of the Human Eye",
    category: "Ocular Anatomy",
    readTime: "3 min",
    summary:
      "Understanding how anterior optics interact with the posterior neurosensory structures explains both clinical signs of diabetic eye disease and factors influencing retinal image quality.",
    keyPoints: [
      "Optical Path: Light passes through the cornea, crystalline lens, and transparent vitreous gel before reaching the retina.",
      "Posterior Pole: The optic nerve head, macula, and central fovea occupy the central field captured in 45° fundus photography.",
      "Vitreoretinal Interface: Pathological vessels in PDR grow along the posterior vitreous surface, creating bleeding and traction risk.",
    ],
    clinicalPearl:
      "Media opacities such as diabetic cataracts in the lens or blood suspended in the vitreous attenuate red/green contrast across the fundus photograph.",
    imagePath: "/training-cases/normal-right-eye.jpg",
    imageCaption:
      "Normal right-eye (OD) posterior pole photograph paired with an interactive sagittal cross-section below.",
    imageCredit: "Wikimedia Commons (CC0 1.0)",
    showEyeDiagram: true,
  },
  {
    id: "understanding-retina",
    order: 3,
    title: "Understanding the Retina",
    category: "Retinal Anatomy",
    readTime: "3 min",
    summary:
      "Systematic fundus interpretation relies on recognizing normal retinal landmarks and understanding the histologic layers where distinct diabetic lesions form.",
    keyPoints: [
      "Optic Disc: Nasal to the macula (~1.5 mm diameter); assess sharp disc margins, physiological cup-to-disc ratio, and central vessel emergence.",
      "Macula & Fovea: Situated ~2 disc diameters temporal to the optic disc; the darker foveal avascular zone governs sharp central vision.",
      "Vascular Arcades: Paired arterioles (brighter red, narrower, 2:3 ratio) and venules (darker red, wider) arching above and below the macula.",
      "Histologic Stratification: Superficial nerve fiber lesions (cotton wool spots, flame hemorrhages) differ visibly from deep intraretinal lesions (hard exudates, blot hemorrhages).",
    ],
    clinicalPearl:
      "Always inspect the optic disc first, trace all four arcades outward, and examine the macula last so bright exudates never distract from subtle disc neovascularization.",
    imagePath: "/training-cases/normal-left-eye.jpg",
    imageCaption:
      "Interactive normal left-eye (OS) fundus photograph. Select any anatomical pin to inspect normal criteria.",
    imageCredit: "Wikimedia Commons (CC0 1.0)",
    showRetinalDepthDiagram: true,
    interactivePins: [
      {
        id: "pin-disc",
        label: "Optic Nerve Head",
        detail:
          "Sharp margins, healthy orange neuroretinal rim, normal central cup without fine looping new vessels.",
        x: 0.14,
        y: 0.53,
        colorHex: "#0F766E",
      },
      {
        id: "pin-fovea",
        label: "Fovea & Macula",
        detail:
          "Darker avascular center ~2.5 disc diameters temporal to the disc; critical zone where exudates threaten acuity.",
        x: 0.49,
        y: 0.52,
        colorHex: "#0891B2",
      },
      {
        id: "pin-sup-arcade",
        label: "Superior Temporal Arcade",
        detail:
          "Smooth arteriovenous crossings without venous beading, loops, or adjacent microaneurysms.",
        x: 0.46,
        y: 0.23,
        colorHex: "#059669",
      },
      {
        id: "pin-inf-arcade",
        label: "Inferior Temporal Arcade",
        detail: "Consistent vessel caliber tapering smoothly into peripheral capillaries.",
        x: 0.52,
        y: 0.80,
        colorHex: "#059669",
      },
    ],
  },
  {
    id: "microaneurysms",
    order: 4,
    title: "Microaneurysms",
    category: "Lesion Atlas",
    readTime: "2 min",
    summary:
      "Microaneurysms are focal, saccular dilations of retinal capillaries caused by pericyte loss. They represent the earliest clinically detectable sign of diabetic retinopathy.",
    keyPoints: [
      "Morphology: Tiny, sharply defined round red dots measuring <125 µm (smaller than the width of a major vein at the disc margin).",
      "Distribution: Frequently appear temporal to the macula and near small terminal capillaries.",
      "Red-Free Advantage: Green-channel filtering darkens hemoglobin against the background, sharply improving detection.",
      "Grading Impact: Presence of microaneurysms alone defines Mild NPDR (ICDR Grade 1).",
    ],
    clinicalPearl:
      "Size differentiates a microaneurysm from a dot hemorrhage on color fundus photography: discrete round red dots <125 µm are graded as microaneurysms.",
    imagePath: "/training-cases/npdr-background-eda03.jpg",
    imageCaption:
      "Early background NPDR (NEI EDA03) demonstrating sparse pinpoint microaneurysms and small dot hemorrhages.",
    imageCredit: "National Eye Institute / NIH (Public Domain)",
    interactivePins: [
      {
        id: "pin-ma-1",
        label: "Superonasal Microaneurysm",
        detail: "Pinpoint deep-red capillary dilation adjacent to fine superior vasculature.",
        x: 0.32,
        y: 0.33,
        colorHex: "#0891B2",
      },
      {
        id: "pin-ma-2",
        label: "Temporal Macular Cluster",
        detail:
          "Subtle small red dots temporal to the macula; best appreciated at ≥2x magnification or Red-Free view.",
        x: 0.61,
        y: 0.42,
        colorHex: "#0891B2",
      },
    ],
  },
  {
    id: "hemorrhages",
    order: 5,
    title: "Retinal Hemorrhages",
    category: "Lesion Atlas",
    readTime: "3 min",
    summary:
      "Intraretinal hemorrhages occur when weakened capillaries or microaneurysms rupture. Their shape indicates the retinal layer in which blood accumulates.",
    keyPoints: [
      "Dot & Blot Hemorrhages: Deeper in the inner nuclear and outer plexiform layers where vertical tissue confines blood into round or irregular blotches.",
      "Flame-Shaped Hemorrhages: Superficial in the nerve fiber layer, tracking parallel to axonal bundles in feathery radial streaks.",
      "Severity Marker: Under the ETDRS 4-2-1 rule, ≥20 intraretinal hemorrhages in each of all 4 quadrants independently classifies Severe NPDR (Grade 3).",
    ],
    clinicalPearl:
      "Deep dark-red blot hemorrhages across multiple quadrants signal widespread capillary fragility and high risk of imminent progression to proliferative disease.",
    imagePath: "/training-cases/dr-cws-hemorrhages.png",
    imageCaption:
      "Source-annotated retinal photograph highlighting clustered intraretinal hemorrhages alongside ischemic cotton wool spots.",
    imageCredit: "Wikimedia Commons (CC BY-SA 4.0)",
  },
  {
    id: "hard-exudates",
    order: 6,
    title: "Hard Exudates",
    category: "Lesion Atlas",
    readTime: "3 min",
    summary:
      "Hard exudates are extracellular accumulations of plasma lipids and lipoproteins that precipitate within the outer plexiform layer after chronic vascular leakage.",
    keyPoints: [
      "Morphology: Bright yellow-white, refractile, waxy specks with crisp, sharply defined margins.",
      "Circinate Pattern: Frequently form rings or partial arcs encircling a focal cluster of leaking microaneurysms.",
      "Macular Edema Clue: Hard exudates are markers of fluid leakage; when located near the macula, they strongly indicate Diabetic Macular Edema (DME).",
    ],
    clinicalPearl:
      "Hard exudates threatening the foveal center constitute a referable finding requiring OCT imaging and specialist management regardless of overall NPDR grade.",
    imagePath: "/training-cases/dr-dme-nei.jpg",
    imageCaption:
      "NEI clinical reference showing a classic circinate ring of waxy yellow hard exudates surrounding the macula.",
    imageCredit: "National Eye Institute / NIH (Public Domain)",
    interactivePins: [
      {
        id: "pin-he-ring",
        label: "Circinate Exudate Ring",
        detail:
          "Sharply demarcated waxy yellow lipid plaques ringing an area of chronic microvascular hyperpermeability.",
        x: 0.62,
        y: 0.35,
        colorHex: "#D97706",
      },
      {
        id: "pin-he-inf",
        label: "Inferior Macular Plaque",
        detail: "Confluent hard exudate deposition threatening central foveal vision.",
        x: 0.54,
        y: 0.67,
        colorHex: "#D97706",
      },
    ],
  },
  {
    id: "cotton-wool-spots",
    order: 7,
    title: "Cotton Wool Spots",
    category: "Lesion Atlas",
    readTime: "2 min",
    summary:
      "Cotton wool spots are focal ischemic microinfarcts of the retinal nerve fiber layer caused by precapillary arteriolar occlusion and axoplasmic stasis.",
    keyPoints: [
      "Morphology: Fluffy, pale grey-white patches with soft, feathered borders following nerve fiber striations.",
      "Superficial Position: Because they reside in the superficial nerve fiber layer, they frequently obscure underlying retinal vessels.",
      "Key Comparison: Soft, pale, feathered borders = Cotton Wool Spot (ischemia); sharp, waxy, bright yellow borders = Hard Exudate (lipid leakage).",
    ],
    clinicalPearl:
      "When you identify cotton wool spots, immediately scrutinize neighboring vessels for venous beading or IRMA—ischemic retinas frequently harbor severe NPDR features nearby.",
    imagePath: "/training-cases/dr-cws-hemorrhages.png",
    imageCaption:
      "Annotated retinal fundus photograph illustrating fluffy pale cotton wool spots above the macula and hemorrhages below.",
    imageCredit: "Wikimedia Commons (CC BY-SA 4.0)",
  },
  {
    id: "neovascularization",
    order: 8,
    title: "Neovascularization",
    category: "Lesion Atlas",
    readTime: "3 min",
    summary:
      "Severe retinal hypoxia stimulates excess VEGF release, driving abnormal new blood vessels to proliferate onto the retinal surface or optic disc.",
    keyPoints: [
      "NVD (Neovascularization of the Disc): Fine, lacy loops of abnormal vessels on or within 1 disc diameter of the optic nerve head.",
      "NVE (Neovascularization Elsewhere): Abnormal preretinal vascular tufts arising outside the disc margin near ischemic capillary dropout zones.",
      "Complications: Fragile new vessels lack tight junctions, bleeding easily into the vitreous or contracting into tractional retinal detachment.",
    ],
    clinicalPearl:
      "Unlike normal vessels that branch dichotomously and taper smoothly, neovascular fronds form chaotic, fine looping networks crossing over normal vascular beds.",
    imagePath: "/training-cases/pdr-proliferative-eda01.jpg",
    imageCaption:
      "NEI clinical photograph (EDA01) showing dense neovascularization of the optic disc (NVD) with cotton wool spots.",
    imageCredit: "National Eye Institute / NIH (Public Domain)",
    interactivePins: [
      {
        id: "pin-nvd",
        label: "Neovascularization of the Disc",
        detail:
          "Fine, tortuous arborizing capillary networks proliferating over the optic nerve head.",
        x: 0.49,
        y: 0.50,
        colorHex: "#BE123C",
      },
      {
        id: "pin-nvd-cws",
        label: "Adjacent Ischemic Infarct",
        detail:
          "Cotton wool spot reflecting severe surrounding retinal hypoxia driving VEGF release.",
        x: 0.30,
        y: 0.78,
        colorHex: "#7C3AED",
      },
    ],
  },
  {
    id: "npdr-classification",
    order: 9,
    title: "NPDR Severity Classification",
    category: "Clinical Protocol",
    readTime: "3 min",
    summary:
      "Non-Proliferative Diabetic Retinopathy (Grades 1–3) spans the spectrum from isolated microaneurysms to severe multi-quadrant vascular ischemia governed by the ETDRS 4-2-1 rule.",
    keyPoints: [
      "Grade 1 (Mild NPDR): Microaneurysms only—non-referable, managed with annual/9–12 month monitoring and glycemic control.",
      "Grade 2 (Moderate NPDR): More than microaneurysms alone (hemorrhages, hard exudates, occasional cotton wool spots) but less than Severe NPDR.",
      "Grade 3 (Severe NPDR — 4-2-1 Rule): ANY ONE of ≥20 intraretinal hemorrhages in all 4 quadrants, definite venous beading in ≥2 quadrants, or prominent IRMA in ≥1 quadrant.",
    ],
    clinicalPearl:
      "Patients reaching Severe NPDR carry an approximately 50% risk of progressing to Proliferative DR within 1 year if left unmonitored.",
    imagePath: "/training-cases/dr-exudates-ma.png",
    imageCaption:
      "Moderate NPDR example showing focal hard exudates and scattered microaneurysms/hemorrhages.",
    imageCredit: "Wikimedia Commons (CC BY 4.0)",
    comparisonTable: [
      {
        grade: "Grade 0",
        diagnosis: "No Diabetic Retinopathy",
        criteria: "No visible abnormalities",
        management: "Annual dilated or fundus screening",
      },
      {
        grade: "Grade 1",
        diagnosis: "Mild NPDR",
        criteria: "Microaneurysms only",
        management: "Repeat screening in 9–12 months; optimize HbA1c/BP",
      },
      {
        grade: "Grade 2",
        diagnosis: "Moderate NPDR",
        criteria: "More than microaneurysms alone; less than 4-2-1 Severe NPDR",
        management: "Refer to ophthalmologist within 3–6 months",
      },
      {
        grade: "Grade 3",
        diagnosis: "Severe NPDR",
        criteria:
          "4-2-1 Rule: ≥20 hemorrhages in 4 quadrants, OR venous beading in 2+, OR prominent IRMA in 1+",
        management: "Urgent ophthalmology referral within 2–4 weeks",
      },
      {
        grade: "Grade 4",
        diagnosis: "Proliferative DR",
        criteria: "Neovascularization (NVD / NVE) and/or vitreous/preretinal hemorrhage",
        management: "Immediate specialist referral (<1 week) for anti-VEGF / PRP",
      },
    ],
  },
  {
    id: "pdr-overview",
    order: 10,
    title: "Proliferative Diabetic Retinopathy",
    category: "Clinical Protocol",
    readTime: "3 min",
    summary:
      "Proliferative Diabetic Retinopathy (ICDR Grade 4) represents sight-threatening advanced disease characterized by preretinal neovascularization, vitreous hemorrhage, or panretinal photocoagulation intervention.",
    keyPoints: [
      "Active PDR: Any definitive NVD, NVE, preretinal (subhyaloid) boat-shaped hemorrhage, or vitreous hemorrhage.",
      "High-Risk PDR: NVD ≥ 1/3–1/4 disc area, any NVD with vitreous hemorrhage, or NVE ≥ 1/2 disc area with vitreous hemorrhage.",
      "Treated PDR Recognition: Hundreds of evenly spaced peripheral circular laser burns (panretinal photocoagulation / PRP) indicate established PDR management.",
    ],
    clinicalPearl:
      "Never downgrade a scan showing extensive 360° peripheral PRP laser burns to Mild/Moderate NPDR—recognize prior laser intervention for Proliferative DR.",
    imagePath: "/training-cases/pdr-scatter-laser-eda09.jpg",
    imageCaption:
      "Advanced PDR managed with peripheral panretinal photocoagulation (PRP) laser burns (NEI EDA09).",
    imageCredit: "National Eye Institute / NIH (Public Domain)",
  },
  {
    id: "clinical-interpretation",
    order: 11,
    title: "Clinical Interpretation of Retinal Images",
    category: "Clinical Protocol",
    readTime: "3 min",
    summary:
      "Consistent clinical grading requires a disciplined five-step reading workflow rather than scanning randomly for bright or dark spots.",
    keyPoints: [
      "Step 1 — Quality & Laterality: Verify focus, illumination, artifacts, and identify OS vs. OD.",
      "Step 2 — Optic Disc: Confirm sharp margins and inspect closely for fine lacy NVD loops.",
      "Step 3 — Four Quadrants & Arcades: Sweep each arcade for microaneurysms, dot/blot hemorrhages, venous beading, and IRMA.",
      "Step 4 — Macula & Fovea: Inspect carefully in normal and Red-Free view for pinpoint microaneurysms or hard exudate rings (DME).",
      "Step 5 — Periphery & Prior Treatment: Check mid-periphery for cotton wool spots, NVE, or PRP/focal laser marks before assigning final ICDR grade.",
    ],
    clinicalPearl:
      "Form your independent clinical impression BEFORE reviewing AI Grad-CAM heatmaps to avoid anchoring bias—then inspect Grad-CAM to verify peripheral attention.",
    imagePath: "/training-cases/dr-focal-laser-eda10.jpg",
    imageCaption:
      "Complex follow-up fundus (NEI EDA10) illustrating macular hard exudates alongside focal laser photocoagulation marks.",
    imageCredit: "National Eye Institute / NIH (Public Domain)",
  },
];
