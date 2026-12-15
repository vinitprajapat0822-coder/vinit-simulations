'use strict';
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '../..');
const DATA = path.join(ROOT, 'data/chemistry/periodic-table');
function loadBundle() {
  const files = ['elements.v1.json','property-registry.v1.json','sources.v1.json','trend-values.v1.json','electron-configurations.v1.json','compound-trends.v1.json','molecular-models.v1.json','crystal-structures.v1.json','atomic-spectral-lines.v1.json','ionic-radii.v1.json','nist-ionization-energies.v1.json','elemental-abundance.v1.json','successive-ionization-energies.v1.json','limiting-ionic-conductivities.v1.json'];
  const keys = ['data/chemistry/periodic-table/elements.v1.json','data/chemistry/periodic-table/property-registry.v1.json','data/chemistry/periodic-table/sources.v1.json','data/chemistry/periodic-table/trend-values.v1.json','data/chemistry/periodic-table/electron-configurations.v1.json','data/chemistry/periodic-table/compound-trends.v1.json','data/chemistry/periodic-table/molecular-models.v1.json','data/chemistry/periodic-table/crystal-structures.v1.json','data/chemistry/periodic-table/atomic-spectral-lines.v1.json','data/chemistry/periodic-table/ionic-radii.v1.json','data/chemistry/periodic-table/nist-ionization-energies.v1.json','data/chemistry/periodic-table/elemental-abundance.v1.json','data/chemistry/periodic-table/successive-ionization-energies.v1.json','data/chemistry/periodic-table/limiting-ionic-conductivities.v1.json'];
  return Object.fromEntries(files.map((file, i) => [keys[i], JSON.parse(fs.readFileSync(path.join(DATA, file), 'utf8'))]));
}
function buildCoverageAudit(data) {
  const byPath = (p) => data[p];
  const elements = byPath("data/chemistry/periodic-table/elements.v1.json").records;
  const registry = byPath("data/chemistry/periodic-table/property-registry.v1.json").properties;
  const sources = byPath("data/chemistry/periodic-table/sources.v1.json").sources;
  const trends = byPath("data/chemistry/periodic-table/trend-values.v1.json");
  const configs = byPath("data/chemistry/periodic-table/electron-configurations.v1.json");
  const compound = byPath("data/chemistry/periodic-table/compound-trends.v1.json");
  const molecules = byPath("data/chemistry/periodic-table/molecular-models.v1.json").molecules;
  const crystals = byPath("data/chemistry/periodic-table/crystal-structures.v1.json").structures;
  const spectra = byPath("data/chemistry/periodic-table/atomic-spectral-lines.v1.json");
  const ionicRadii = byPath("data/chemistry/periodic-table/ionic-radii.v1.json");
  const nistIonization = byPath("data/chemistry/periodic-table/nist-ionization-energies.v1.json");
  const abundance = byPath("data/chemistry/periodic-table/elemental-abundance.v1.json");
  const selectedIonization = byPath("data/chemistry/periodic-table/successive-ionization-energies.v1.json");
  const conductivity = byPath("data/chemistry/periodic-table/limiting-ionic-conductivities.v1.json");
  const sourceIds = new Set(sources.map(x => x.id));
  const moduleIds = new Set(compound.modules.map(x => x.id));
  const direct = {
    atomic_radius:["pubchemAtomicRadiusPm","number"],
    first_ionization_energy:["nistFirstIonizationEnergyEv","number","primary"],
    electron_affinity:["electronAffinityEv","number"],
    electronegativity:["electronegativityPauling","number"],
    density:["densityGPerCm3","number"],
    melting_point:["meltingPointK","number"],
    boiling_point:["boilingPointK","number"],
    oxidation_states:["oxidationStates","categorical"]
  };
  const selected = {
    metallic_character:{symbols:["N","P","As","Sb","Bi"],modules:["metallic-character-group15"],kind:"qualitative_series"},
    electropositivity:{symbols:["N","P","As","Sb","Bi"],modules:["metallic-character-group15"],kind:"qualitative_series"},
    oxidizing_nature:{symbols:["F","Cl","Br","I"],modules:["halogen-redox"],kind:"numeric_and_qualitative_species_series"},
    reducing_nature:{symbols:["N","P","As","Sb","Bi","O","S","Se","Te"],modules:["group15-hydrides","group16-hydrides"],kind:"qualitative_species_series"},
    hydride_stability:{symbols:["N","P","As","Sb","Bi","O","S","Se","Te"],modules:["group15-hydrides","group16-hydrides"],kind:"qualitative_and_selected_numeric_species_series"},
    hydride_acidic_character:{symbols:["O","S","Se","Te"],modules:["group16-hydrides"],kind:"aqueous_species_series"},
    hydride_basic_character:{symbols:["N","P","As","Sb","Bi"],modules:["group15-hydrides"],kind:"qualitative_species_series"},
    oxide_basic_character:{symbols:["Na","Mg","Al","Si","P","S","Cl","N","As","Sb","Bi"],modules:["period3-oxides","group15-oxides"],kind:"qualitative_compound_series"},
    oxide_acidic_character:{symbols:["Na","Mg","Al","Si","P","S","Cl","N","As","Sb","Bi"],modules:["period3-oxides","group15-oxides"],kind:"qualitative_compound_series"},
    oxide_amphoteric_character:{symbols:["Al","As","Sb"],modules:["period3-oxides","group15-oxides"],kind:"qualitative_compound_examples"},
    oxoacid_strength:{symbols:["Cl","Br","I"],modules:["oxoacid-strength"],kind:"qualitative_acid_species_series"},
    halide_covalent_character:{symbols:["Na","Mg","Al","Li","F","Cl","Br","I","Bi"],modules:["fajans-halides"],kind:"qualitative_compound_examples"},
    carbonate_thermal_stability:{symbols:["Be","Mg","Ca","Sr","Ba"],modules:["group2-carbonates-nitrates"],kind:"qualitative_compound_series"},
    nitrate_thermal_stability:{symbols:["Be","Mg","Ca","Sr","Ba"],modules:["group2-carbonates-nitrates"],kind:"qualitative_compound_series"},
    sulfate_thermal_stability:{symbols:["Be","Mg","Ca","Sr","Ba"],modules:["group2-sulfates-hydroxides"],kind:"qualitative_compound_series"},
    hydroxide_thermal_stability:{symbols:["Be","Mg","Ca","Sr","Ba"],modules:["group2-sulfates-hydroxides"],kind:"qualitative_compound_series"},
    hydration_enthalpy:{symbols:["Li","Na","K","Mg","Ca","Sr","Ba"],modules:["hydration-enthalpy"],kind:"selected_ion_numeric_series"},
    fajans_rule_effect:{symbols:["Na","Mg","Al","Li","F","Cl","Br","I","Bi"],modules:["fajans-halides"],kind:"qualitative_compound_examples"},
    bond_length:{symbols:["H","O","N","C","S","Se","Te"],modules:["group16-hydrides"],kind:"selected_molecular_and_hydride_examples"},
    bond_enthalpy:{symbols:["H","O","S","Se","Te"],modules:["group16-hydrides"],kind:"selected_hydride_species_values"},
    bond_angle:{symbols:["H","O","N","C"],modules:[],kind:"selected_molecular_geometry_examples"}
  };
  const configBySymbol = new Map(configs.records.map(x => [x.symbol,x]));
  const trendByNumber = new Map(trends.records.map(x => [x.atomicNumber,x]));
  const propertyDefs = new Map(registry.map(x => [x.id,x]));
  const propertyStatusCodes = [
    "secondary_numeric_value","secondary_categorical_value","missing_in_current_snapshot",
    "slater_input_source_listed","slater_input_calculated","slater_input_predicted",
    "selected_species_or_compound_context","not_in_imported_series",
    "term_requires_confirmation","not_a_periodic_element_property",
    "compound_context_not_scalar","not_ingested","primary_qualified_numeric_value",
    "abundance_source_column_values"
  ];
  function statusFor(element, property) {
    if (direct[property.id]) {
      const [field, kind] = direct[property.id];
      const value = trendByNumber.get(element.atomicNumber)?.[field];
      if (kind === "number") return typeof value === "number" && Number.isFinite(value) ? (arguments.length > 2 && arguments[2] === "primary" ? "primary_qualified_numeric_value" : (direct[property.id][2] === "primary" ? "primary_qualified_numeric_value" : "secondary_numeric_value")) : "missing_in_current_snapshot";
      return typeof value === "string" && value.trim() ? "secondary_categorical_value" : "missing_in_current_snapshot";
    }
    if (property.id === "ionic_radius") {
      const hasRows = ionicRadii.records.some(row => row.elementSymbol === element.symbol);
      return hasRows ? "selected_species_or_compound_context" : "not_in_imported_series";
    }
    if (property.id === "successive_ionization_energies") {
      const hasRows = nistIonization.records.some(row => row.elementSymbol === element.symbol) || selectedIonization.records.some(row => row.elementSymbol === element.symbol);
      return hasRows ? "selected_species_or_compound_context" : "not_in_imported_series";
    }
    if (property.id === "elemental_abundance") {
      const row = abundance.records.find(record => record.symbol === element.symbol);
      const groups = row ? [row.earthContinentalCrust,row.earthUpperCrust,row.seaWater,row.sunAndSolarSystem] : [];
      const hasValue = groups.some(group => Object.values(group || {}).some(cell => typeof cell.numericValue === "number" && Number.isFinite(cell.numericValue)));
      return hasValue ? "abundance_source_column_values" : "not_in_imported_series";
    }
    if (property.id === "molar_conductivity") {
      return conductivity.records.some(row => row.representativeElementSymbol === element.symbol) ? "selected_species_or_compound_context" : "not_in_imported_series";
    }
    if (property.id === "effective_nuclear_charge" || property.id === "screening_effect") {
      const c = configBySymbol.get(element.symbol);
      if (!c) return "not_ingested";
      return c.status === "predicted" ? "slater_input_predicted" : c.status === "calculated" ? "slater_input_calculated" : "slater_input_source_listed";
    }
    if (selected[property.id]) {
      return selected[property.id].symbols.includes(element.symbol) ? "selected_species_or_compound_context" : "not_in_imported_series";
    }
    if (property.id === "jahnteller_effect" || property.scope === "unresolved") return "term_requires_confirmation";
    if (property.id === "carbocation_stability") return "not_a_periodic_element_property";
    if (property.id === "valency_with_respect_to_oxygen" || property.id === "valency_with_respect_to_hydrogen") return "compound_context_not_scalar";
    return "not_ingested";
  }
  const matrix = elements.map(e => {
    const statuses = {};
    for (const p of registry) statuses[p.id] = statusFor(e,p);
    return {atomicNumber:e.atomicNumber,symbol:e.symbol,period:e.period,group:e.group,block:e.block,family:e.family,propertyStatus:statuses};
  });
  const allPropertyCoverage = registry.map(p => {
    const counts = {};
    for (const code of propertyStatusCodes) counts[code] = 0;
    for (const row of matrix) counts[row.propertyStatus[p.id]]++;
    const sourcesForProperty = [...new Set([...(p.sourceIds||[]),...(p.primarySourceIds||[]),...(p.supplementalSourceIds||[])])];
    return {
      id:p.id,label:p.label,scope:p.scope,registryStatus:p.status||"unspecified",
      acceptedUnits:p.acceptedUnits||[],requiredContextFields:p.requiredContextFields||[],
      sourceIds:sourcesForProperty,sourceReferencesResolved:sourcesForProperty.length ? sourcesForProperty.every(id=>sourceIds.has(id)) : null,
      selectedModuleIds:selected[p.id]?.modules||[],
      selectedSeriesKind:selected[p.id]?.kind||null,
      coverageCounts:counts
    };
  });
  const trendMetrics = Object.entries(trends.coverage).map(([id,v])=>({id,available:v.available,missing:v.missing,total:v.available+v.missing,field:trends.propertyDefinitions[id]?.sourceField||null}));
  const sourceReferences = [];
  for (const e of elements) for (const id of (e.sourceIds||[])) sourceReferences.push({where:`element:${e.symbol}`,id});
  for (const p of registry) for (const id of [...(p.sourceIds||[]),...(p.primarySourceIds||[]),...(p.supplementalSourceIds||[])]) sourceReferences.push({where:`property:${p.id}`,id});
  for (const m of compound.modules) for (const id of (m.sourceIds||[])) sourceReferences.push({where:`module:${m.id}`,id});
  for (const c of crystals) sourceReferences.push({where:`crystal:${c.id}`,id:c.sourceId});
  for (const s of spectra.species) sourceReferences.push({where:`spectrum:${s.id}`,id:s.sourceId});
  sourceReferences.push({where:"trend-snapshot",id:trends.sourceId},{where:"electron-configurations",id:configs.sourceId});
  for (const row of ionicRadii.records) sourceReferences.push({where:`ionic-radius:${row.id}`,id:row.sourceId});
  for (const row of nistIonization.records) sourceReferences.push({where:`nist-ionization:${row.id}`,id:row.sourceId});
  sourceReferences.push({where:"elemental-abundance",id:abundance.sourceId});
  for (const row of selectedIonization.records) sourceReferences.push({where:`selected-ionization:${row.id}`,id:row.sourceId});
  for (const row of conductivity.records) sourceReferences.push({where:`limiting-conductivity:${row.ion}`,id:row.sourceId});
  const unresolvedReferences = sourceReferences.filter(x=>!sourceIds.has(x.id));
  const matrixCount = matrix.length * registry.length;
  const directNumericValues = trendMetrics.filter(x=>x.id!=="oxidationStates").reduce((sum,x)=>sum+x.available,0);
  const directNumericMissing = trendMetrics.filter(x=>x.id!=="oxidationStates").reduce((sum,x)=>sum+x.missing,0);
  const oxidationAvailable = trends.records.filter(x=>typeof x.oxidationStates==="string"&&x.oxidationStates.trim()).length;
  const moduleNumericRows = compound.modules.reduce((sum,m)=>sum+(m.numericTable?.rows?.length||0),0);
  const moduleNumericTables = compound.modules.filter(m=>m.numericTable?.rows?.length).length;
  const statusTotals = {};
  for (const code of propertyStatusCodes) statusTotals[code] = 0;
  for (const row of matrix) for (const code of Object.values(row.propertyStatus)) statusTotals[code]++;
  const unresolvedPropertyIds = registry.filter(p=>p.scope==="unresolved"||p.status?.includes("confirmation")).map(p=>p.id);
  return {
    schemaVersion:"1.0.0",
    auditId:"vsh-elemental-observatory-phase7-coverage-audit",
    auditPolicy:"Coverage and provenance inventory only. Presence of a value does not certify independent scientific accuracy; no missing values are filled or inferred.",
    sourceSnapshot:{trendSnapshotDate:trends.snapshotDate,trendAccessedDate:trends.accessedDate,sourceRegistryAccessedDate:byPath("data/chemistry/periodic-table/sources.v1.json").accessedDate,elementDatasetId:byPath("data/chemistry/periodic-table/elements.v1.json").datasetId},
    summary:{
      elementRecords:elements.length,propertyDefinitions:registry.length,matrixCells:matrixCount,
      directNumericTrendValues:directNumericValues,directNumericTrendSlots:trendMetrics.filter(x=>x.id!=="oxidationStates").reduce((sum,x)=>sum+x.total,0),
      directNumericTrendMissing:directNumericMissing,oxidationStateCategoricalRecords:oxidationAvailable,
      slaterConfigurationInputs:configs.records.length,compoundModules:compound.moduleCount,
      compoundModulesWithNumericTables:moduleNumericTables,compoundNumericRows:moduleNumericRows,
      crystalStructures:crystals.length,molecularModels:molecules.length,
      spectrumSpecies:spectra.species.length,spectralLines:spectra.species.reduce((sum,x)=>sum+x.lines.length,0),
      sourceRegistryRecords:sources.length,unresolvedSourceReferences:unresolvedReferences.length,
      unresolvedPropertyTerms:unresolvedPropertyIds.length,
      numericTrendMetricCount:trendMetrics.filter(x=>x.id!=="oxidationStates").length,
      numericTrendValueFillRatePercent:Number((directNumericValues/(trendMetrics.filter(x=>x.id!=="oxidationStates").reduce((sum,x)=>sum+x.total,0))*100).toFixed(1)),
      shannonIonicRadiusRecords:ionicRadii.records.length,shannonIonicRadiusElements:ionicRadii.elementCount,
      nistIonizationRows:nistIonization.recordCount,nistStage1:nistIonization.stages.find(x=>x.stage===1).available,
      nistStage2:nistIonization.stages.find(x=>x.stage===2).available,nistStage3:nistIonization.stages.find(x=>x.stage===3).available,
      abundanceSourceElements:abundance.coverage.sourceElements,abundanceSourceColumns:Object.keys(abundance.coverage.sourceColumns).length,
      abundanceNumericValues:abundance.coverage.availableSourceValues,limitingIonicConductivityRecords:conductivity.recordCount
    },
    statusCodeDefinitions:{
      secondary_numeric_value:"Numeric value present in the adapted secondary snapshot; primary-source cross-validation remains pending.",
      secondary_categorical_value:"Categorical value present in the adapted secondary snapshot; species context must be checked.",
      missing_in_current_snapshot:"No value in the current imported snapshot; this is not zero.",
      slater_input_source_listed:"Electron configuration is source-listed and can be used as input to the Slater estimate; calculated Zeff is orbital/model dependent.",
      slater_input_calculated:"Configuration is marked calculated; downstream Slater output remains an approximate model result.",
      slater_input_predicted:"Configuration is predicted; downstream Slater output is an approximate teaching estimate, not measured data.",
      selected_species_or_compound_context:"A sourced selected series/example exists; this does not establish a universal element-level constant.",
      not_in_imported_series:"Not represented in the presently imported selected species/compound series.",
      term_requires_confirmation:"Registry term is ambiguous/provisional and must not be presented as a settled measured property.",
      not_a_periodic_element_property:"This belongs to a different chemistry context and is not a periodic-table scalar.",
      compound_context_not_scalar:"Values depend on a named compound/species and oxidation state; no universal element-level scalar is asserted.",
      not_ingested:"A schema exists but no applicable value/model dataset is currently ingested."
    },
    trendMetrics,
    propertyCoverage:allPropertyCoverage,
    statusTotals,
    elementMatrix:matrix,
    datasetInventory:{
      atomicWeights:{records:elements.length,ciaawAbridgedStandardWeight:elements.filter(x=>x.atomicWeight.status==="verified-abridged-standard-weight").length,radioactiveIsotopeReferences:elements.filter(x=>x.atomicWeight.status==="radioactive-isotope-reference").length},
      electronConfigurations:{records:configs.records.length,statusCounts:configs.records.reduce((a,x)=>(a[x.status]=(a[x.status]||0)+1,a),{})},
      compoundModules:compound.modules.map(m=>({id:m.id,title:m.title,rankings:m.rankings?.length||0,numericRows:m.numericTable?.rows?.length||0,sourceIds:m.sourceIds||[]})),
      crystalStructures:crystals.map(x=>({id:x.id,codId:x.codId,sourceId:x.sourceId,spaceGroup:x.spaceGroup?.symbol||null})),
      molecularModels:molecules.map(x=>({id:x.id,formula:x.formula,sourceUrl:x.source?.url||null})),
      spectra:spectra.species.map(x=>({id:x.id,label:x.label,sourceId:x.sourceId,lineCount:x.lines.length})),
      phase8:{
        ionicRadii:{records:ionicRadii.records.length,elements:ionicRadii.elementCount,sourceIds:ionicRadii.sourceIds},
        nistIonization:{records:nistIonization.recordCount,stages:nistIonization.stages,qualifierCounts:nistIonization.records.reduce((a,x)=>(a[x.sourceNotation]=(a[x.sourceNotation]||0)+1,a),{})},
        elementalAbundance:{records:abundance.records.length,coverage:abundance.coverage,license:abundance.license,sourceId:abundance.sourceId},
        selectedLongerIonization:{records:selectedIonization.recordCount,elements:selectedIonization.elements.length},
        limitingIonicConductivity:{records:conductivity.recordCount,conditions:"water, 298.15 K, infinite dilution"}
      }
    },
    sourceAudit:{sourceRegistryRecords:sources.length,checkedReferences:sourceReferences.length,unresolvedReferences},
    unresolvedPropertyIds,
    qualityCaveats:[
      "The adapted PubChem/Folio values are secondary snapshot values, not individually cross-validated primary measurements.",
      "Atomic-radius definition, density phase/conditions, melting-point allotrope/pressure and boiling-point pressure are not fully normalised.",
      "The 12 compound modules are selected family/species examples; they do not populate every compound for every element.",
      "Shannon ionic radii are structural conventions indexed by charge, coordination and spin; they are not hydrated radii.",
      "Elemental abundance values are source-separated reservoir estimates; column units differ and values are not averaged. Z=95–118 remain missing.",
      "Thirteen limiting ionic conductivity values are selected aqueous ion values at infinite dilution and 298.15 K; they are not neutral-element properties.",
      "Molecular geometries and bond parameters are representative teaching examples, not a complete bond-property database.",
      "NIST spectral values cover only the species and lines listed; synthetic audio is sonification, not actual material sound.",
      "A coverage status is not an accuracy score. Accuracy requires source-by-source independent validation with conditions and uncertainty."
    ]
  };
}
function writeAudit() {
  const audit = buildCoverageAudit(loadBundle());
  if (audit.sourceAudit.unresolvedReferences.length) throw new Error('Unresolved source references: ' + JSON.stringify(audit.sourceAudit.unresolvedReferences));
  const out = path.join(DATA, 'coverage-audit.v1.json');
  fs.writeFileSync(out, JSON.stringify(audit, null, 2) + '\n');
  return audit;
}
if (require.main === module) {
  const audit = writeAudit();
  process.stdout.write(JSON.stringify({result:'PASS', elements:audit.summary.elementRecords, properties:audit.summary.propertyDefinitions, matrixCells:audit.summary.matrixCells, directNumericTrendValues:audit.summary.directNumericTrendValues, directNumericTrendMissing:audit.summary.directNumericTrendMissing, sourceReferences:audit.sourceAudit.checkedReferences}, null, 2) + '\n');
}
module.exports = { buildCoverageAudit, loadBundle, writeAudit };
