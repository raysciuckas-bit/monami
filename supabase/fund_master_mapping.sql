-- Mon Ami ERP: Fund Master List mapping (fund -> LLC -> property)
-- Run in Supabase: SQL Editor > New query > paste this whole file > Run.
-- Safe to run more than once. Properties are linked to their LLC and fund by Yardi
-- property code (P code), which is unique. The name is used only for the few properties
-- that have no P code yet. Funds and LLCs are matched by name. Records that already
-- exist keep their id and any other details; only the links are set.
-- Each property is stamped with masterListName (its name in the Fund Master List), so
-- the script still finds it after a Yardi upload renames it or adds its code.
-- The Fund Master List is treated as the source of truth for:
--   * which fund(s) each LLC belongs to (entity.funds; ownership % kept if already entered)
--   * which LLC owns each property (property.entityId)
-- Generated from "Fund Master List.xlsx". Data notes are listed at the bottom.

do $mapping$
declare
  p jsonb := $fm${
 "remove": [
  "CHA Properties 82+16=98 Properties",
  "4800 S Wood St",
  "4800 S Wood St (Residential)"
 ],
 "funds": [
  {
   "key": "fund_mon_ami_partners_llc",
   "name": "Mon Ami Partners LLC",
   "type": "Fund"
  },
  {
   "key": "fund_mon_ami_partners_ii_llc",
   "name": "Mon Ami Partners II LLC",
   "type": "Fund"
  },
  {
   "key": "fund_mon_ami_partners_3_llc",
   "name": "Mon Ami Partners 3 LLC",
   "type": "Fund"
  },
  {
   "key": "fund_family_holdings_llc",
   "name": "Family Holdings LLC",
   "type": "Fund"
  },
  {
   "key": "fund_mon_ami_grandview_holdings_llc",
   "name": "Mon Ami Grandview Holdings LLC",
   "type": "Fund"
  },
  {
   "key": "fund_mon_ami_mc_holdings_llc",
   "name": "Mon Ami MC Holdings LLC",
   "type": "Fund"
  },
  {
   "key": "fund_mon_ami_partners_qozf_llc",
   "name": "Mon Ami Partners QOZF LLC",
   "type": "Fund"
  },
  {
   "key": "fund_mon_ami_rg_llc",
   "name": "Mon Ami RG LLC",
   "type": "Fund"
  },
  {
   "key": "fund_mon_ami_twin_lakes_retail_spv_llc",
   "name": "Mon Ami Twin Lakes Retail SPV LLC",
   "type": "SPV"
  },
  {
   "key": "fund_ma_battle_creek_jv_llc",
   "name": "MA Battle Creek JV LLC",
   "type": "JV"
  },
  {
   "key": "fund_tempo_ventures_llc_saumil_oza",
   "name": "Tempo Ventures LLC (Saumil Oza)",
   "type": "Fund"
  },
  {
   "key": "fund_beam_and_balance_qozf_llc",
   "name": "Beam and Balance QOZF LLC",
   "type": "Fund"
  },
  {
   "key": "fund_holy_key_llc",
   "name": "Holy Key LLC",
   "type": "Fund"
  },
  {
   "key": "fund_anand_sheth",
   "name": "Anand Sheth",
   "type": "Fund"
  },
  {
   "key": "fund_mar_shum_llc",
   "name": "MAR - Shum LLC",
   "type": "Fund"
  },
  {
   "key": "fund_belgium_properties",
   "name": "Belgium Properties",
   "type": "Fund"
  }
 ],
 "entities": [
  {
   "key": "ent_country_holdings_5_llc",
   "name": "Country Holdings 5 LLC",
   "funds": [
    "fund_mon_ami_partners_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_mon_ami_partners_nm_llc",
   "name": "Mon Ami Partners NM LLC",
   "funds": [
    "fund_mon_ami_partners_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_mon_ami_partners_me_llc",
   "name": "Mon Ami Partners ME LLC",
   "funds": [
    "fund_mon_ami_partners_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_mon_ami_partners_oh_llc",
   "name": "Mon Ami Partners OH LLC",
   "funds": [
    "fund_mon_ami_partners_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_mon_ami_partners_ca_llc",
   "name": "Mon Ami Partners CA LLC",
   "funds": [
    "fund_mon_ami_partners_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_mon_ami_partners_wooster_llc",
   "name": "Mon Ami Partners Wooster LLC",
   "funds": [
    "fund_mon_ami_partners_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_kona_from_above",
   "name": "Kona From above",
   "funds": [
    "fund_mon_ami_partners_ii_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_open_shake_cooper",
   "name": "Open Shake cooper",
   "funds": [
    "fund_mon_ami_partners_ii_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_zo_partners",
   "name": "ZO Partners",
   "funds": [
    "fund_mon_ami_partners_ii_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_ph_th_industrial_llc",
   "name": "PH TH Industrial LLC",
   "funds": [
    "fund_mon_ami_partners_ii_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_mapii_1301_wabash_llc",
   "name": "MAPII 1301 Wabash LLC",
   "funds": [
    "fund_mon_ami_partners_ii_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_ma_fern_valley_llc",
   "name": "MA Fern Valley LLC",
   "funds": [
    "fund_mon_ami_partners_ii_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_ma_ashland_oh_llc",
   "name": "MA Ashland OH LLC",
   "funds": [
    "fund_mon_ami_partners_ii_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_ma_bluebonnet_llc_1b",
   "name": "MA Bluebonnet LLC (1B)",
   "funds": [
    "fund_mon_ami_partners_3_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_ma_pelahatchie_owner_llc",
   "name": "MA Pelahatchie Owner LLC",
   "funds": [
    "fund_mon_ami_partners_3_llc",
    "fund_mon_ami_mc_holdings_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_ma_marine_city_owner_llc",
   "name": "MA Marine City Owner LLC",
   "funds": [
    "fund_mon_ami_partners_3_llc",
    "fund_mon_ami_mc_holdings_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_industrial_park_street_owner_llc",
   "name": "Industrial Park Street Owner LLC",
   "funds": [
    "fund_mon_ami_partners_3_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_ma_swv_okc_industrial_owner_llc",
   "name": "MA SWV OKC Industrial Owner LLC",
   "funds": [
    "fund_mon_ami_partners_3_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_harrison_cooper_llc_mohawk_north",
   "name": "Harrison Cooper LLC (Mohawk North)",
   "funds": [
    "fund_family_holdings_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_old_town_square_ots",
   "name": "Old Town Square - OTS",
   "funds": [
    "fund_family_holdings_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_old_town_village_east_i_otve_i",
   "name": "Old Town Village East I - OTVE I",
   "funds": [
    "fund_family_holdings_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_old_town_village_east_ii_otve_ii",
   "name": "Old Town Village East II - OTVE II",
   "funds": [
    "fund_family_holdings_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_old_town_village_west_otvw",
   "name": "Old Town Village West - OTVW",
   "funds": [
    "fund_family_holdings_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_mon_ami_grandview_llc",
   "name": "Mon Ami Grandview LLC",
   "funds": [
    "fund_mon_ami_grandview_holdings_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_mon_ami_lexington_llc",
   "name": "Mon Ami Lexington LLC",
   "funds": [
    "fund_mon_ami_grandview_holdings_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_mon_ami_partners_qozf_llc",
   "name": "Mon Ami Partners QOZF LLC",
   "funds": [
    "fund_mon_ami_partners_qozf_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_mon_ami_ktj_llc",
   "name": "Mon Ami KTJ LLC",
   "funds": [
    "fund_mon_ami_rg_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_ph_rhilito_crossing_jv_llc",
   "name": "PH Rhilito Crossing JV LLC",
   "funds": [
    "fund_mon_ami_rg_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_ma_wichita_owner_llc",
   "name": "MA Wichita Owner LLC",
   "funds": [
    "fund_mon_ami_twin_lakes_retail_spv_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_ma_battle_creek_llc",
   "name": "MA Battle Creek LLC",
   "funds": [
    "fund_ma_battle_creek_jv_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_tempo_ventures_llc",
   "name": "Tempo Ventures LLC",
   "funds": [
    "fund_tempo_ventures_llc_saumil_oza"
   ],
   "parent": null
  },
  {
   "key": "ent_beam_and_balance_llc",
   "name": "Beam and balance LLC",
   "funds": [
    "fund_beam_and_balance_qozf_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_beam_and_balance_2_llc",
   "name": "Beam and Balance 2 LLC",
   "funds": [
    "fund_beam_and_balance_qozf_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_holy_key_llc",
   "name": "Holy Key LLC",
   "funds": [
    "fund_holy_key_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_12th_street_chicago_heights_llc",
   "name": "12th Street Chicago Heights, LLC",
   "funds": [
    "fund_anand_sheth"
   ],
   "parent": null
  },
  {
   "key": "ent_anand_deepa_arla",
   "name": "Anand & Deepa Arla",
   "funds": [
    "fund_anand_sheth"
   ],
   "parent": null
  },
  {
   "key": "ent_ande_holdings_llc",
   "name": "Ande Holdings LLC",
   "funds": [
    "fund_anand_sheth"
   ],
   "parent": null
  },
  {
   "key": "ent_das_homes_llc",
   "name": "DAS Homes LLC",
   "funds": [
    "fund_anand_sheth"
   ],
   "parent": null
  },
  {
   "key": "ent_ma_trafalgar_llc",
   "name": "MA Trafalgar LLC",
   "funds": [
    "fund_anand_sheth"
   ],
   "parent": null
  },
  {
   "key": "ent_port_edwards_llc",
   "name": "Port Edwards LLC",
   "funds": [
    "fund_anand_sheth"
   ],
   "parent": null
  },
  {
   "key": "ent_mar_hvs_llc",
   "name": "MAR - HVS LLC",
   "funds": [
    "fund_anand_sheth"
   ],
   "parent": null
  },
  {
   "key": "ent_mar_juhi_llc",
   "name": "MAR - Juhi LLC",
   "funds": [
    "fund_anand_sheth"
   ],
   "parent": null
  },
  {
   "key": "ent_mar_riyan_llc",
   "name": "MAR - Riyan LLC",
   "funds": [
    "fund_anand_sheth"
   ],
   "parent": null
  },
  {
   "key": "ent_mav_madison_developments_llc",
   "name": "MAV - Madison Developments LLC",
   "funds": [
    "fund_anand_sheth"
   ],
   "parent": null
  },
  {
   "key": "ent_mon_ami_km_llc",
   "name": "Mon Ami KM LLC",
   "funds": [
    "fund_anand_sheth"
   ],
   "parent": null
  },
  {
   "key": "ent_fqc_ny_llc",
   "name": "FQC NY LLC",
   "funds": [
    "fund_anand_sheth"
   ],
   "parent": null
  },
  {
   "key": "ent_mon_ami_properties_llc",
   "name": "Mon Ami Properties LLC",
   "funds": [
    "fund_anand_sheth"
   ],
   "parent": null
  },
  {
   "key": "ent_mon_ami_realty_circle_line_investment",
   "name": "Mon Ami Realty Circle Line Investment",
   "funds": [
    "fund_anand_sheth"
   ],
   "parent": null
  },
  {
   "key": "ent_mon_ami_realty_llc",
   "name": "Mon Ami Realty LLC",
   "funds": [
    "fund_anand_sheth"
   ],
   "parent": null
  },
  {
   "key": "ent_mon_ami_ventures_llc",
   "name": "Mon Ami Ventures LLC",
   "funds": [
    "fund_anand_sheth"
   ],
   "parent": null
  },
  {
   "key": "ent_mon_ami_dream_chi_llc",
   "name": "Mon Ami Dream Chi LLC",
   "funds": [],
   "parent": "ent_mon_ami_properties_llc"
  },
  {
   "key": "ent_mar_shum_llc",
   "name": "MAR Shum LLC",
   "funds": [
    "fund_mar_shum_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_country_holding_llc",
   "name": "Country Holding LLC",
   "funds": [
    "fund_mar_shum_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_country_holdings_2_llc",
   "name": "Country Holdings 2 LLC",
   "funds": [
    "fund_mar_shum_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_ma_4400_n_clark_llc",
   "name": "MA 4400 N Clark LLC",
   "funds": [
    "fund_mar_shum_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_country_holdings_3_llc",
   "name": "Country Holdings 3 LLC",
   "funds": [
    "fund_mar_shum_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_hero_sj_llc",
   "name": "Hero SJ LLC",
   "funds": [
    "fund_mar_shum_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_ma_14800_pulaski_llc",
   "name": "MA 14800 Pulaski LLC",
   "funds": [
    "fund_mar_shum_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_one_earth_holdings_llc",
   "name": "One Earth Holdings LLC",
   "funds": [
    "fund_mar_shum_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_one_earth_ky_llc",
   "name": "One Earth KY LLC",
   "funds": [
    "fund_mar_shum_llc"
   ],
   "parent": null
  },
  {
   "key": "ent_511_s_church_jv_llc",
   "name": "511 S Church JV LLC",
   "funds": [
    "fund_belgium_properties"
   ],
   "parent": null
  },
  {
   "key": "ent_charlie_from_above_llc",
   "name": "Charlie From Above LLC",
   "funds": [
    "fund_belgium_properties"
   ],
   "parent": null
  },
  {
   "key": "ent_facet_holdings_llc_1539_devon",
   "name": "Facet Holdings LLC (1539 Devon)",
   "funds": [
    "fund_belgium_properties"
   ],
   "parent": null
  },
  {
   "key": "ent_facet_holdings_llc_kensington_llc",
   "name": "Facet Holdings LLC - Kensington LLC",
   "funds": [
    "fund_belgium_properties"
   ],
   "parent": null
  },
  {
   "key": "ent_mon_ami_alwar_llc",
   "name": "Mon Ami Alwar LLC",
   "funds": [
    "fund_belgium_properties"
   ],
   "parent": null
  },
  {
   "key": "ent_silent_enterprises_llc",
   "name": "Silent Enterprises LLC",
   "funds": [
    "fund_belgium_properties"
   ],
   "parent": null
  },
  {
   "key": "ent_silent_holdings_llc",
   "name": "Silent Holdings LLC",
   "funds": [
    "fund_belgium_properties"
   ],
   "parent": null
  },
  {
   "key": "ent_silent_properties_llc",
   "name": "Silent Properties LLC",
   "funds": [
    "fund_belgium_properties"
   ],
   "parent": null
  }
 ],
 "properties": [
  {
   "key": "p0000236",
   "code": "p0000236",
   "name": "1642 S Burlington Ave",
   "entity": "ent_country_holdings_5_llc",
   "funds": []
  },
  {
   "key": "p0000237",
   "code": "p0000237",
   "name": "806 Broadway Street (Land)",
   "entity": "ent_country_holdings_5_llc",
   "funds": []
  },
  {
   "key": "p0000239",
   "code": "p0000239",
   "name": "808 N Broadway Street - Commercial",
   "entity": "ent_country_holdings_5_llc",
   "funds": []
  },
  {
   "key": "p0000246",
   "code": "p0000246",
   "name": "808 N Broadway Street - Residential",
   "entity": "ent_country_holdings_5_llc",
   "funds": []
  },
  {
   "key": "p0000247",
   "code": "p0000247",
   "name": "108 Valley Dr",
   "entity": "ent_country_holdings_5_llc",
   "funds": []
  },
  {
   "key": "p0000276",
   "code": "p0000276",
   "name": "3200-3220 N. Milwaukee Ave.",
   "entity": "ent_country_holdings_5_llc",
   "funds": []
  },
  {
   "key": "p0000282",
   "code": "p0000282",
   "name": "251-253 W 95th St",
   "entity": "ent_country_holdings_5_llc",
   "funds": []
  },
  {
   "key": "p0000300",
   "code": "p0000300",
   "name": "9224-9244 S Stony Island Ave",
   "entity": "ent_country_holdings_5_llc",
   "funds": []
  },
  {
   "key": "p0000317",
   "code": "p0000317",
   "name": "Vermillion Plaza",
   "entity": "ent_country_holdings_5_llc",
   "funds": []
  },
  {
   "key": "p0000329",
   "code": "p0000329",
   "name": "2706 W Peterson Ave - Commercial",
   "entity": "ent_country_holdings_5_llc",
   "funds": []
  },
  {
   "key": "p0000330",
   "code": "p0000330",
   "name": "2706 W Peterson Ave - Residential",
   "entity": "ent_country_holdings_5_llc",
   "funds": []
  },
  {
   "key": "p0000338",
   "code": "p0000338",
   "name": "2800 & 2802 W Chicago Ave",
   "entity": "ent_country_holdings_5_llc",
   "funds": []
  },
  {
   "key": "p0000340",
   "code": "p0000340",
   "name": "2808 W Chicago Ave",
   "entity": "ent_country_holdings_5_llc",
   "funds": []
  },
  {
   "key": "p0000341",
   "code": "p0000341",
   "name": "2816 W Chicago Ave",
   "entity": "ent_country_holdings_5_llc",
   "funds": []
  },
  {
   "key": "p0000343",
   "code": "p0000343",
   "name": "2820-2822 W Chicago Ave",
   "entity": "ent_country_holdings_5_llc",
   "funds": []
  },
  {
   "key": "p0000364",
   "code": "p0000364",
   "name": "Alpine Plaza",
   "entity": "ent_country_holdings_5_llc",
   "funds": []
  },
  {
   "key": "p0000244",
   "code": "p0000244",
   "name": "1011 W Avenue",
   "entity": "ent_mon_ami_partners_nm_llc",
   "funds": []
  },
  {
   "key": "p0000310",
   "code": "p0000310",
   "name": "52 Spruce",
   "entity": "ent_mon_ami_partners_me_llc",
   "funds": []
  },
  {
   "key": "p0000281",
   "code": "p0000281",
   "name": "102-110 Main st",
   "entity": "ent_mon_ami_partners_me_llc",
   "funds": []
  },
  {
   "key": "p0000294",
   "code": "p0000294",
   "name": "1250 - 1270 East 105th St",
   "entity": "ent_mon_ami_partners_oh_llc",
   "funds": []
  },
  {
   "key": "p0000352",
   "code": "p0000352",
   "name": "918 S Alabama Ave",
   "entity": "ent_mon_ami_partners_oh_llc",
   "funds": []
  },
  {
   "key": "p0000353",
   "code": "p0000353",
   "name": "1451 Spruce St",
   "entity": "ent_mon_ami_partners_oh_llc",
   "funds": []
  },
  {
   "key": "p0000319",
   "code": "p0000319",
   "name": "6316 Umbra Road",
   "entity": "ent_mon_ami_partners_ca_llc",
   "funds": []
  },
  {
   "key": "p0000380",
   "code": "p0000380",
   "name": "2461-2489 Bauman Dr",
   "entity": "ent_mon_ami_partners_wooster_llc",
   "funds": []
  },
  {
   "key": "p0000311",
   "code": "p0000311",
   "name": "1203 North Hobart",
   "entity": "ent_kona_from_above",
   "funds": []
  },
  {
   "key": "p0000325",
   "code": "p0000325",
   "name": "425 W Gibson st",
   "entity": "ent_kona_from_above",
   "funds": []
  },
  {
   "key": "p0000346",
   "code": "p0000346",
   "name": "3020 N Lincoln Ave",
   "entity": "ent_open_shake_cooper",
   "funds": []
  },
  {
   "key": "p0000348",
   "code": "p0000348",
   "name": "1033 W Van Buren",
   "entity": "ent_zo_partners",
   "funds": []
  },
  {
   "key": "p0000358",
   "code": "p0000358",
   "name": "1441 & 1383 Aberdeen ave",
   "entity": "ent_ph_th_industrial_llc",
   "funds": []
  },
  {
   "key": "p0000396",
   "code": "p0000396",
   "name": "1301 S Wabash ave",
   "entity": "ent_mapii_1301_wabash_llc",
   "funds": []
  },
  {
   "key": "p0000451",
   "code": "p0000451",
   "name": "1301 S Wabash ave",
   "entity": "ent_mapii_1301_wabash_llc",
   "funds": []
  },
  {
   "key": "p0000417",
   "code": "p0000417",
   "name": "1111-1117 Claremont",
   "entity": "ent_ma_ashland_oh_llc",
   "funds": []
  },
  {
   "key": "p0000411",
   "code": "p0000411",
   "name": "5915-21 Bluebonnet Blvd",
   "entity": "ent_ma_bluebonnet_llc_1b",
   "funds": []
  },
  {
   "key": "p0000434",
   "code": "p0000434",
   "name": "301 Brooks Street",
   "entity": "ent_ma_pelahatchie_owner_llc",
   "funds": []
  },
  {
   "key": "p0000435",
   "code": "p0000435",
   "name": "4341 Highway 80 West",
   "entity": "ent_ma_pelahatchie_owner_llc",
   "funds": []
  },
  {
   "key": "p0000436",
   "code": "p0000436",
   "name": "4326 Highway 80 West",
   "entity": "ent_ma_pelahatchie_owner_llc",
   "funds": []
  },
  {
   "key": "p0000437",
   "code": "p0000437",
   "name": "208 Industrial Drive",
   "entity": "ent_ma_pelahatchie_owner_llc",
   "funds": []
  },
  {
   "key": "p0000427",
   "code": "p0000427",
   "name": "766 Degurse Avenue",
   "entity": "ent_ma_marine_city_owner_llc",
   "funds": []
  },
  {
   "key": "p0000398",
   "code": "p0000398",
   "name": "202, 400, & 409 Industrial Park Street",
   "entity": "ent_industrial_park_street_owner_llc",
   "funds": []
  },
  {
   "key": "p0000445",
   "code": "p0000445",
   "name": "1300 SE 82nd Street",
   "entity": "ent_ma_swv_okc_industrial_owner_llc",
   "funds": []
  },
  {
   "key": "p0000386",
   "code": "p0000386",
   "name": "70-74 Grandview Plaza Shopping Center",
   "entity": "ent_mon_ami_grandview_llc",
   "funds": []
  },
  {
   "key": "p0000390",
   "code": "p0000390",
   "name": "896 Bowling Green",
   "entity": "ent_mon_ami_lexington_llc",
   "funds": []
  },
  {
   "key": "p0000347",
   "code": "p0000347",
   "name": "8604 W Brown Deer Rd, Unit 3",
   "entity": "ent_mon_ami_partners_qozf_llc",
   "funds": []
  },
  {
   "key": "p0000368",
   "code": "p0000368",
   "name": "15800-15840 S Harlem Ave",
   "entity": "ent_mon_ami_ktj_llc",
   "funds": []
  },
  {
   "key": "p0000379",
   "code": "p0000379",
   "name": "5811-5861 Forest Hills Rd",
   "entity": "ent_mon_ami_ktj_llc",
   "funds": []
  },
  {
   "key": "p0000377",
   "code": "p0000377",
   "name": "4206 - 4262 North 1st Avenue",
   "entity": "ent_ph_rhilito_crossing_jv_llc",
   "funds": []
  },
  {
   "key": "p0000429",
   "code": "p0000429",
   "name": "2020 N Amidon Ave",
   "entity": "ent_ma_wichita_owner_llc",
   "funds": []
  },
  {
   "key": "p0000439",
   "code": "p0000439",
   "name": "3600 Capital Avenue SW",
   "entity": "ent_ma_battle_creek_llc",
   "funds": []
  },
  {
   "key": "p0000015",
   "code": "p0000015",
   "name": "161 W Harrison #C102",
   "entity": "ent_tempo_ventures_llc",
   "funds": []
  },
  {
   "key": "p0000285",
   "code": "p0000285",
   "name": "319 E Saint Catherine St.",
   "entity": "ent_beam_and_balance_llc",
   "funds": []
  },
  {
   "key": "p0000327",
   "code": "p0000327",
   "name": "160 - 170 Eastgate Rd",
   "entity": "ent_beam_and_balance_llc",
   "funds": []
  },
  {
   "key": "p0000061",
   "code": "p0000061",
   "name": "6522 S. Ellis Ave.",
   "entity": "ent_beam_and_balance_2_llc",
   "funds": []
  },
  {
   "key": "p0000291",
   "code": "p0000291",
   "name": "11022 S Vernon Avenue",
   "entity": "ent_beam_and_balance_2_llc",
   "funds": []
  },
  {
   "key": "p0000315",
   "code": "p0000315",
   "name": "120 E Clark Street",
   "entity": "ent_beam_and_balance_2_llc",
   "funds": []
  },
  {
   "key": "p0000016",
   "code": "p0000016",
   "name": "3923 N Ashland Avenue",
   "entity": "ent_holy_key_llc",
   "funds": []
  },
  {
   "key": "p0000046",
   "code": "p0000046",
   "name": "7423 W Archer Avenue, Unit-1W",
   "entity": "ent_holy_key_llc",
   "funds": []
  },
  {
   "key": "p0000326",
   "code": "p0000326",
   "name": "1311 - 1315 E Main St / 102 S 13th Ave",
   "entity": "ent_holy_key_llc",
   "funds": []
  },
  {
   "key": "p0000026",
   "code": "p0000026",
   "name": "1434 W Montrose",
   "entity": "ent_12th_street_chicago_heights_llc",
   "funds": []
  },
  {
   "key": "p0000048",
   "code": "p0000048",
   "name": "161 W Harrison St Unit 1106 - 1108",
   "entity": "ent_anand_deepa_arla",
   "funds": []
  },
  {
   "key": "p0000049",
   "code": "p0000049",
   "name": "233 E 13th St #503",
   "entity": "ent_anand_deepa_arla",
   "funds": []
  },
  {
   "key": "p0000096",
   "code": "p0000096",
   "name": "4920 Garden Green",
   "entity": "ent_ande_holdings_llc",
   "funds": []
  },
  {
   "key": "p0000157",
   "code": "p0000157",
   "name": "227 Ottawa Ave",
   "entity": "ent_ande_holdings_llc",
   "funds": []
  },
  {
   "key": "p0000025",
   "code": "p0000025",
   "name": "3612 W Lincoln Hwy",
   "entity": "ent_das_homes_llc",
   "funds": []
  },
  {
   "key": "p0000423",
   "code": "p0000423",
   "name": "7 Trafalgar",
   "entity": "ent_ma_trafalgar_llc",
   "funds": []
  },
  {
   "key": "p0000459",
   "code": "p0000459",
   "name": "1998 Port Edwards",
   "entity": "ent_port_edwards_llc",
   "funds": []
  },
  {
   "key": "p0000023",
   "code": "p0000023",
   "name": "216 W Madison St",
   "entity": "ent_mar_hvs_llc",
   "funds": []
  },
  {
   "key": "p0000028",
   "code": "p0000028",
   "name": "4001 N Perryville Rd",
   "entity": "ent_mar_juhi_llc",
   "funds": []
  },
  {
   "key": "p0000037",
   "code": "p0000037",
   "name": "1800 Circuit Dr",
   "entity": "ent_mar_riyan_llc",
   "funds": []
  },
  {
   "key": "p0000086",
   "code": "p0000086",
   "name": "205 E Washington Round",
   "entity": "ent_mar_riyan_llc",
   "funds": []
  },
  {
   "key": "p0000039",
   "code": "p0000039",
   "name": "1149 E Sibley Blvd",
   "entity": "ent_mav_madison_developments_llc",
   "funds": []
  },
  {
   "key": "p0000337",
   "code": "p0000337",
   "name": "975 W College St",
   "entity": "ent_mon_ami_km_llc",
   "funds": []
  },
  {
   "key": "p0000382",
   "code": "p0000382",
   "name": "1843 J A Cocharan Bypass",
   "entity": null,
   "funds": [
    "fund_anand_sheth"
   ]
  },
  {
   "key": "p0000359",
   "code": "p0000359",
   "name": "1272 Upper Front st",
   "entity": "ent_fqc_ny_llc",
   "funds": []
  },
  {
   "key": "p0000030",
   "code": "p0000030",
   "name": "2314 W Route 120",
   "entity": "ent_mon_ami_properties_llc",
   "funds": []
  },
  {
   "key": "p0000033",
   "code": "p0000033",
   "name": "2269 N Sheridan Rd",
   "entity": "ent_mon_ami_properties_llc",
   "funds": []
  },
  {
   "key": "p0000087",
   "code": "p0000087",
   "name": "Forest View Subdivision (Land)",
   "entity": "ent_mon_ami_properties_llc",
   "funds": []
  },
  {
   "key": "p0000089",
   "code": "p0000089",
   "name": "(Tax Sale) 2417 - 2421 Sheridan Rd. (Land)",
   "entity": "ent_mon_ami_properties_llc",
   "funds": []
  },
  {
   "key": "p0000090",
   "code": "p0000090",
   "name": "SEC Ackman & Ronan (Land)",
   "entity": "ent_mon_ami_properties_llc",
   "funds": []
  },
  {
   "key": "p0000304",
   "code": "p0000304",
   "name": "1315 Prince Drive",
   "entity": "ent_mon_ami_properties_llc",
   "funds": []
  },
  {
   "key": "p0000084",
   "code": "p0000084",
   "name": "Apple Valley and Green Meadow (Land)",
   "entity": "ent_mon_ami_realty_circle_line_investment",
   "funds": []
  },
  {
   "key": "p0000094",
   "code": "p0000094",
   "name": "3635 - 3637 W. Roosevelt Rd (Land)",
   "entity": "ent_mon_ami_realty_circle_line_investment",
   "funds": []
  },
  {
   "key": "p0000010",
   "code": "p0000010",
   "name": "1450 W Webster Ave - Commercial & Residential",
   "entity": "ent_mon_ami_realty_llc",
   "funds": []
  },
  {
   "key": "p0000251",
   "code": "p0000251",
   "name": "1450 W Webster Ave - Commercial & Residential",
   "entity": "ent_mon_ami_realty_llc",
   "funds": []
  },
  {
   "key": "p0000038",
   "code": "p0000038",
   "name": "305-317 Oswalt Ave",
   "entity": "ent_mon_ami_realty_llc",
   "funds": []
  },
  {
   "key": "p0000091",
   "code": "p0000091",
   "name": "(Tax Sale) 7975 W 175th St (Land)",
   "entity": "ent_mon_ami_realty_llc",
   "funds": []
  },
  {
   "key": "p0000036",
   "code": "p0000036",
   "name": "1250-1254 W 127th Street",
   "entity": "ent_mon_ami_ventures_llc",
   "funds": []
  },
  {
   "key": "p0000052",
   "code": "p0000052",
   "name": "2427 N Clybourn, Unit-B",
   "entity": "ent_mon_ami_ventures_llc",
   "funds": []
  },
  {
   "key": "p0000441",
   "code": "p0000441",
   "name": "2630 S Throop",
   "entity": null,
   "funds": []
  },
  {
   "key": "p0000440",
   "code": "p0000440",
   "name": "301 S Front St",
   "entity": null,
   "funds": []
  },
  {
   "key": "p0000081",
   "code": "p0000081",
   "name": "40186 & 40220 N IL Rte 59 (Antioch Land)",
   "entity": "ent_mon_ami_realty_llc",
   "funds": []
  },
  {
   "key": "p0000088",
   "code": "p0000088",
   "name": "3680 Casimer Pulaski Dr. (Land)",
   "entity": "ent_mon_ami_properties_llc",
   "funds": []
  },
  {
   "key": "p0000029",
   "code": "p0000029",
   "name": "24659 W Grasslake Rd",
   "entity": "ent_mon_ami_properties_llc",
   "funds": []
  },
  {
   "key": "p0000082",
   "code": "p0000082",
   "name": "1525 Nations Dr (Land)",
   "entity": "ent_mon_ami_properties_llc",
   "funds": []
  },
  {
   "key": "p0000083",
   "code": "p0000083",
   "name": "1545 Nations Dr (Land)",
   "entity": "ent_mon_ami_properties_llc",
   "funds": []
  },
  {
   "key": "p0000035",
   "code": "p0000035",
   "name": "113 - 117 W Chicago St",
   "entity": "ent_mar_shum_llc",
   "funds": []
  },
  {
   "key": "p0000047",
   "code": "p0000047",
   "name": "16W611 Mockingbird Lane Unit 102",
   "entity": "ent_mar_shum_llc",
   "funds": []
  },
  {
   "key": "p0000252",
   "code": "p0000252",
   "name": "1922 W 47th St (Residential)",
   "entity": "ent_mar_shum_llc",
   "funds": []
  },
  {
   "key": "p0000009",
   "code": "p0000009",
   "name": "1922 W 47th Street",
   "entity": "ent_mar_shum_llc",
   "funds": []
  },
  {
   "key": "p0000018",
   "code": "p0000018",
   "name": "2009 W Belmont Ave.",
   "entity": "ent_mar_shum_llc",
   "funds": []
  },
  {
   "key": "p0000045",
   "code": "p0000045",
   "name": "3396 I-75 Business Spur",
   "entity": "ent_country_holding_llc",
   "funds": []
  },
  {
   "key": "p0000055",
   "code": "p0000055",
   "name": "4547 S Union St",
   "entity": "ent_country_holdings_2_llc",
   "funds": []
  },
  {
   "key": "p0000277",
   "code": "p0000277",
   "name": "4848 N Sheridan Rd",
   "entity": "ent_country_holdings_2_llc",
   "funds": []
  },
  {
   "key": "p0000020",
   "code": "p0000020",
   "name": "6232 - 6238 N Broadway Ave",
   "entity": "ent_country_holdings_2_llc",
   "funds": []
  },
  {
   "key": "p0000412",
   "code": "p0000412",
   "name": "4400 N Clark St",
   "entity": "ent_ma_4400_n_clark_llc",
   "funds": []
  },
  {
   "key": "p0000405",
   "code": "p0000405",
   "name": "4400 N Clark St (Residential)",
   "entity": "ent_ma_4400_n_clark_llc",
   "funds": []
  },
  {
   "key": "p0000019",
   "code": "p0000019",
   "name": "2624 W Armitage Avenue",
   "entity": "ent_country_holdings_3_llc",
   "funds": []
  },
  {
   "key": "p0000376",
   "code": "p0000376",
   "name": "1409 E Highway 350",
   "entity": "ent_hero_sj_llc",
   "funds": []
  },
  {
   "key": "p0000408",
   "code": "p0000408",
   "name": "14800 Pulaski Rd",
   "entity": "ent_ma_14800_pulaski_llc",
   "funds": []
  },
  {
   "key": "p0000065",
   "code": "p0000065",
   "name": "1742 N Bissel",
   "entity": "ent_one_earth_holdings_llc",
   "funds": []
  },
  {
   "key": "p0000070",
   "code": "p0000070",
   "name": "3102 Belknap Beach Rd",
   "entity": null,
   "funds": [
    "fund_mar_shum_llc"
   ]
  },
  {
   "key": "p0000407",
   "code": "p0000407",
   "name": "511 South Church St",
   "entity": "ent_511_s_church_jv_llc",
   "funds": []
  },
  {
   "key": "p0000027",
   "code": "p0000027",
   "name": "5450 Wansford Way",
   "entity": "ent_charlie_from_above_llc",
   "funds": []
  },
  {
   "key": "p0000363",
   "code": "p0000363",
   "name": "1539 West Devon Avenue",
   "entity": "ent_facet_holdings_llc_1539_devon",
   "funds": []
  },
  {
   "key": "p0000031",
   "code": "p0000031",
   "name": "303 E Kensington + Land",
   "entity": "ent_facet_holdings_llc_kensington_llc",
   "funds": []
  },
  {
   "key": "p0000420",
   "code": "p0000420",
   "name": "38 Palazzo",
   "entity": "ent_mon_ami_alwar_llc",
   "funds": []
  },
  {
   "key": "p0000005",
   "code": "p0000005",
   "name": "1910 W North Ave Unit 100",
   "entity": "ent_silent_enterprises_llc",
   "funds": []
  },
  {
   "key": "p0000006",
   "code": "p0000006",
   "name": "820-860 S Wheeling Road",
   "entity": "ent_silent_enterprises_llc",
   "funds": []
  },
  {
   "key": "p0000371",
   "code": "p0000371",
   "name": "15667 - 15682 W. 127th St",
   "entity": "ent_silent_enterprises_llc",
   "funds": []
  },
  {
   "key": "p0000011",
   "code": "p0000011",
   "name": "4425 W 55th St",
   "entity": "ent_silent_holdings_llc",
   "funds": []
  },
  {
   "key": "p0000013",
   "code": "p0000013",
   "name": "5720 W Cermak Road",
   "entity": "ent_silent_holdings_llc",
   "funds": []
  },
  {
   "key": "p0000056",
   "code": "p0000056",
   "name": "4219 W Cullerton St",
   "entity": "ent_silent_holdings_llc",
   "funds": []
  },
  {
   "key": "p0000253",
   "code": "p0000253",
   "name": "4425 W 55th St - Residential",
   "entity": "ent_silent_holdings_llc",
   "funds": []
  },
  {
   "key": "p0000255",
   "code": "p0000255",
   "name": "5720 W Cermak Rd - Residential",
   "entity": "ent_silent_holdings_llc",
   "funds": []
  }
 ],
 "merge": [
  {
   "from": "p0000064",
   "into": "p0000441"
  },
  {
   "from": "p0000241",
   "into": "p0000440"
  }
 ]
}$fm$::jsonb;
  x jsonb; rid text; prev jsonb; links jsonb; ids text[];
  fmap jsonb := '{}'::jsonb; emap jsonb := '{}'::jsonb;
begin
  -- 1. Funds
  for x in select * from jsonb_array_elements(p->'funds') loop
    select id into rid from public.records
      where table_name = 'funds' and lower(trim(data->>'name')) = lower(x->>'name') limit 1;
    rid := coalesce(rid, x->>'key');
    insert into public.records (table_name, id, data)
      values ('funds', rid, jsonb_build_object('id', rid, 'name', x->>'name', 'type', x->>'type'))
    on conflict (table_name, id) do update
      set data = public.records.data || jsonb_build_object('id', rid, 'name', x->>'name'), updated_at = now();
    fmap := fmap || jsonb_build_object(x->>'key', rid);
  end loop;

  -- 2. Entities (LLCs) and their fund links
  for x in select * from jsonb_array_elements(p->'entities') loop
    rid := null; prev := null;
    select id, data into rid, prev from public.records
      where table_name = 'entities' and lower(trim(data->>'name')) = lower(x->>'name') limit 1;
    rid := coalesce(rid, x->>'key');
    select coalesce(jsonb_agg(jsonb_build_object(
             'fundId', fmap->>k,
             'pct', (select l->'pct' from jsonb_array_elements(coalesce(prev->'funds', '[]'::jsonb)) l
                     where l->>'fundId' = fmap->>k limit 1))), '[]'::jsonb)
      into links from jsonb_array_elements_text(x->'funds') k;
    insert into public.records (table_name, id, data)
      values ('entities', rid, jsonb_build_object('id', rid, 'name', x->>'name', 'funds', links, 'parentEntityId', null))
    on conflict (table_name, id) do update
      set data = public.records.data || jsonb_build_object('id', rid, 'funds', links), updated_at = now();
    emap := emap || jsonb_build_object(x->>'key', rid);
  end loop;

  -- 3. Holding layers (sub-LLC under a parent LLC)
  for x in select * from jsonb_array_elements(p->'entities') where value->>'parent' is not null loop
    update public.records
      set data = data || jsonb_build_object('parentEntityId', emap->>(x->>'parent')), updated_at = now()
      where table_name = 'entities' and id = emap->>(x->>'key');
  end loop;

  -- 4. Properties and their owning LLC. 1301 S Wabash and 1450 W Webster are one row in the
  --    Fund Master List but two Yardi properties each (Commercial and Residential): both
  --    codes are listed and both get the same LLC. A property with no LLC yet links straight
  --    to its fund (fundIds) and keeps the LLC blank. A property the list puts under
  --    two LLCs gets neither an LLC nor a fund until Ray confirms it.
  --    Each property is matched by its Yardi property code (P code), the unique id.
  --    A name is used only for a property that has no P code in the list yet, and only
  --    to find a record that has no P code either.
  for x in select * from jsonb_array_elements(p->'properties') loop
    select coalesce(jsonb_agg(fmap->>k), '[]'::jsonb) into links from jsonb_array_elements_text(x->'funds') k;
    if x->>'code' is not null then
      rid := null;
      select id into rid from public.records
        where table_name = 'properties'
          and (lower(id) = lower(x->>'code') or lower(trim(data->>'code')) = lower(x->>'code'))
        order by (lower(id) = lower(x->>'code')) desc
        limit 1;
      -- First run after codes were added: the record may still be keyed by name, with no code.
      if rid is null then
        select id into rid from public.records
          where table_name = 'properties' and coalesce(trim(data->>'code'), '') = ''
            and (lower(data->>'masterListName') = lower(x->>'name') or lower(trim(data->>'name')) = lower(x->>'name'))
          order by (lower(data->>'masterListName') = lower(x->>'name')) is true desc
          limit 1;
      end if;
      ids := array[coalesce(rid, x->>'key')];
    else
      -- No P code in the list yet: link every record with this name, so the result is the
      -- same whichever of this script and the Playbook import runs first.
      select coalesce(array_agg(id), '{}') into ids from public.records
        where table_name = 'properties'
          and (lower(data->>'masterListName') = lower(x->>'name') or lower(trim(data->>'name')) = lower(x->>'name'));
      if cardinality(ids) = 0 then ids := array[x->>'key']; end if;
    end if;
    foreach rid in array ids loop
      insert into public.records (table_name, id, data)
        values ('properties', rid, jsonb_build_object('id', rid, 'code', coalesce(x->>'code', ''), 'name', x->>'name',
                'address', x->>'name', 'status', 'Active', 'entityId', emap->>(x->>'entity'), 'fundIds', links,
                'masterListName', x->>'name'))
      on conflict (table_name, id) do update
        set data = public.records.data
                   || jsonb_build_object('id', rid, 'entityId', emap->>(x->>'entity'), 'fundIds', links,
                                         'masterListName', x->>'name')
                   || case when coalesce(public.records.data->>'code', '') = '' and x->>'code' is not null
                           then jsonb_build_object('code', x->>'code') else '{}'::jsonb end,
            updated_at = now();
    end loop;
  end loop;

  -- 4b. One record per P code. If an earlier run made a record by name (no P code) and
  --     the P-code record now exists too, fold the old one into the P-code record:
  --     its details fill blanks, and units, tenants, leasing and statements move over.
  for x in select * from jsonb_array_elements(p->'properties') where value->>'code' is not null loop
    select id into rid from public.records
      where table_name = 'properties' and (lower(id) = lower(x->>'code') or lower(trim(data->>'code')) = lower(x->>'code'))
      order by (lower(id) = lower(x->>'code')) desc limit 1;
    continue when rid is null;
    for prev in select to_jsonb(r) from public.records r
        where r.table_name = 'properties' and r.id <> rid and coalesce(trim(r.data->>'code'), '') = ''
          and (lower(r.data->>'masterListName') = lower(x->>'name') or lower(trim(r.data->>'name')) = lower(x->>'name')) loop
      update public.records t
        set data = (select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) from jsonb_each(prev->'data') d(k, v) where coalesce(v #>> '{}', '') <> '')
                   || (select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) from jsonb_each(t.data) d(k, v) where coalesce(v #>> '{}', '') <> '')
                   || jsonb_build_object('id', rid, 'code', x->>'code'),
            updated_at = now()
        where t.table_name = 'properties' and t.id = rid;
      update public.records set data = jsonb_set(data, '{propertyId}', to_jsonb(rid)), updated_at = now()
        where table_name <> 'properties' and data->>'propertyId' = prev->>'id';
      if to_regclass('public.property_balance_sheet') is not null then
        update public.property_balance_sheet a set property_id = rid where a.property_id = prev->>'id'
          and not exists (select 1 from public.property_balance_sheet b where b.property_id = rid and b.period = a.period and b.account = a.account);
        update public.property_income_statement a set property_id = rid where a.property_id = prev->>'id'
          and not exists (select 1 from public.property_income_statement b where b.property_id = rid and b.period = a.period and b.account = a.account);
        update public.property_monthly_statement a set property_id = rid where a.property_id = prev->>'id'
          and not exists (select 1 from public.property_monthly_statement b where b.property_id = rid and b.period = a.period and b.account = a.account);
      end if;
      delete from public.records where table_name = 'properties' and id = prev->>'id';
    end loop;
  end loop;

  -- 4c. Old Yardi codes Ray retired (2630 S Throop P0000064, 301 S Front St P0000241):
  --     fold that record into the current code, then remove it.
  for x in select * from jsonb_array_elements(p->'merge') loop
    rid := x->>'into';
    for prev in select to_jsonb(r) from public.records r
        where r.table_name = 'properties' and (lower(r.id) = lower(x->>'from') or lower(trim(r.data->>'code')) = lower(x->>'from'))
          and r.id <> rid loop
      update public.records t
        set data = (select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) from jsonb_each(prev->'data') d(k, v) where coalesce(v #>> '{}', '') <> '')
                   || (select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) from jsonb_each(t.data) d(k, v) where coalesce(v #>> '{}', '') <> '')
                   || jsonb_build_object('id', rid, 'code', rid),
            updated_at = now()
        where t.table_name = 'properties' and t.id = rid;
      update public.records set data = jsonb_set(data, '{propertyId}', to_jsonb(rid)), updated_at = now()
        where table_name <> 'properties' and data->>'propertyId' = prev->>'id';
      if to_regclass('public.property_balance_sheet') is not null then
        update public.property_balance_sheet a set property_id = rid where a.property_id = prev->>'id'
          and not exists (select 1 from public.property_balance_sheet b where b.property_id = rid and b.period = a.period and b.account = a.account);
        update public.property_income_statement a set property_id = rid where a.property_id = prev->>'id'
          and not exists (select 1 from public.property_income_statement b where b.property_id = rid and b.period = a.period and b.account = a.account);
        update public.property_monthly_statement a set property_id = rid where a.property_id = prev->>'id'
          and not exists (select 1 from public.property_monthly_statement b where b.property_id = rid and b.period = a.period and b.account = a.account);
      end if;
      delete from public.records where table_name = 'properties' and id = prev->>'id';
    end loop;
  end loop;

  -- 5. Properties taken out of the app: the Family Holdings placeholder (its LLCs stay)
  --    and 4800 S Wood St, which is sold.
  delete from public.records
    where table_name = 'properties'
      and (lower(trim(data->>'name')) in (select lower(v) from jsonb_array_elements_text(p->'remove') v)
           or lower(trim(data->>'masterListName')) in (select lower(v) from jsonb_array_elements_text(p->'remove') v));

  -- 6. Remove placeholder LLCs from earlier imports that no longer own anything.
  delete from public.records e
    where e.table_name = 'entities' and e.data->>'name' like '%(LLC not specified)'
      and not exists (select 1 from public.records pr where pr.table_name = 'properties' and pr.data->>'entityId' = e.id);
end
$mapping$;

-- Check: every fund with its LLC and property counts (rolls up sub-LLCs).
with f as (select id, data->>'name' as fund from public.records where table_name = 'funds'),
e as (select id, data from public.records where table_name = 'entities'),
fe as (
  select f.id fund_id, e.id entity_id from f join e on e.data->'funds' @> jsonb_build_array(jsonb_build_object('fundId', f.id))
  union
  select f.id, c.id from f join e on e.data->'funds' @> jsonb_build_array(jsonb_build_object('fundId', f.id))
    join e c on c.data->>'parentEntityId' = e.id
)
select f.fund,
       count(distinct fe.entity_id) as llcs,
       count(distinct pr.id) as properties
from f left join fe on fe.fund_id = f.id
left join public.records pr on pr.table_name = 'properties'
  and (pr.data->>'entityId' = fe.entity_id
       or (coalesce(pr.data->>'entityId', '') = '' and pr.data->'fundIds' ? f.id))
group by f.fund order by f.fund;
