-- Mon Ami ERP: Fund Master List mapping (fund -> LLC -> property)
-- Run in Supabase: SQL Editor > New query > paste this whole file > Run.
-- Safe to run more than once. Records that already exist (matched by name, or by
-- Yardi property code) keep their id and any other details; only the links are set.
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
  "CHA Properties 82+16=98 Properties"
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
   "key": "prop_1011_w_avenue",
   "code": null,
   "name": "1011 W Avenue",
   "entity": "ent_mon_ami_partners_nm_llc",
   "funds": []
  },
  {
   "key": "prop_52_spruce",
   "code": null,
   "name": "52 Spruce",
   "entity": "ent_mon_ami_partners_me_llc",
   "funds": []
  },
  {
   "key": "prop_102_110_main_st",
   "code": null,
   "name": "102-110 Main st",
   "entity": "ent_mon_ami_partners_me_llc",
   "funds": []
  },
  {
   "key": "prop_1250_1270_east_105th_st",
   "code": null,
   "name": "1250 - 1270 East 105th St",
   "entity": "ent_mon_ami_partners_oh_llc",
   "funds": []
  },
  {
   "key": "prop_918_s_alabama_ave",
   "code": null,
   "name": "918 S Alabama Ave",
   "entity": "ent_mon_ami_partners_oh_llc",
   "funds": []
  },
  {
   "key": "prop_1451_spruce_st",
   "code": null,
   "name": "1451 Spruce St",
   "entity": "ent_mon_ami_partners_oh_llc",
   "funds": []
  },
  {
   "key": "prop_6316_umbra_road",
   "code": null,
   "name": "6316 Umbra Road",
   "entity": "ent_mon_ami_partners_ca_llc",
   "funds": []
  },
  {
   "key": "prop_2461_2489_bauman_dr",
   "code": null,
   "name": "2461-2489 Bauman Dr",
   "entity": "ent_mon_ami_partners_wooster_llc",
   "funds": []
  },
  {
   "key": "prop_1203_north_hobart",
   "code": null,
   "name": "1203 North Hobart",
   "entity": "ent_kona_from_above",
   "funds": []
  },
  {
   "key": "prop_425_w_gibson_st",
   "code": null,
   "name": "425 W Gibson st",
   "entity": "ent_kona_from_above",
   "funds": []
  },
  {
   "key": "prop_3020_n_lincoln_ave",
   "code": null,
   "name": "3020 N Lincoln Ave",
   "entity": "ent_open_shake_cooper",
   "funds": []
  },
  {
   "key": "prop_1033_w_van_buren",
   "code": null,
   "name": "1033 W Van Buren",
   "entity": "ent_zo_partners",
   "funds": []
  },
  {
   "key": "prop_1441_1383_aberdeen_ave",
   "code": null,
   "name": "1441 & 1383 Aberdeen ave",
   "entity": "ent_ph_th_industrial_llc",
   "funds": []
  },
  {
   "key": "prop_1301_s_wabash_ave",
   "code": null,
   "name": "1301 S Wabash ave",
   "entity": "ent_mapii_1301_wabash_llc",
   "funds": []
  },
  {
   "key": "prop_1111_1117_claremont",
   "code": null,
   "name": "1111-1117 Claremont",
   "entity": "ent_ma_ashland_oh_llc",
   "funds": []
  },
  {
   "key": "prop_5915_21_bluebonnet_blvd",
   "code": null,
   "name": "5915-21 Bluebonnet Blvd",
   "entity": "ent_ma_bluebonnet_llc_1b",
   "funds": []
  },
  {
   "key": "prop_301_brooks_street",
   "code": null,
   "name": "301 Brooks Street",
   "entity": "ent_ma_pelahatchie_owner_llc",
   "funds": []
  },
  {
   "key": "prop_4341_highway_80_west",
   "code": null,
   "name": "4341 Highway 80 West",
   "entity": "ent_ma_pelahatchie_owner_llc",
   "funds": []
  },
  {
   "key": "prop_4326_highway_80_west",
   "code": null,
   "name": "4326 Highway 80 West",
   "entity": "ent_ma_pelahatchie_owner_llc",
   "funds": []
  },
  {
   "key": "prop_208_industrial_drive",
   "code": null,
   "name": "208 Industrial Drive",
   "entity": "ent_ma_pelahatchie_owner_llc",
   "funds": []
  },
  {
   "key": "prop_766_degurse_avenue",
   "code": null,
   "name": "766 Degurse Avenue",
   "entity": "ent_ma_marine_city_owner_llc",
   "funds": []
  },
  {
   "key": "prop_202_400_409_industrial_park_street",
   "code": null,
   "name": "202, 400, & 409 Industrial Park Street",
   "entity": "ent_industrial_park_street_owner_llc",
   "funds": []
  },
  {
   "key": "prop_1300_se_82nd_street",
   "code": null,
   "name": "1300 SE 82nd Street",
   "entity": "ent_ma_swv_okc_industrial_owner_llc",
   "funds": []
  },
  {
   "key": "prop_70_74_grandview_plaza_shopping_center",
   "code": null,
   "name": "70-74 Grandview Plaza Shopping Center",
   "entity": "ent_mon_ami_grandview_llc",
   "funds": []
  },
  {
   "key": "prop_896_bowling_green",
   "code": null,
   "name": "896 Bowling Green",
   "entity": "ent_mon_ami_lexington_llc",
   "funds": []
  },
  {
   "key": "prop_8604_w_brown_deer_rd_unit_3",
   "code": null,
   "name": "8604 W Brown Deer Rd, Unit 3",
   "entity": "ent_mon_ami_partners_qozf_llc",
   "funds": []
  },
  {
   "key": "prop_15800_15840_s_harlem_ave",
   "code": null,
   "name": "15800-15840 S Harlem Ave",
   "entity": "ent_mon_ami_ktj_llc",
   "funds": []
  },
  {
   "key": "prop_5811_5861_forest_hills_rd",
   "code": null,
   "name": "5811-5861 Forest Hills Rd",
   "entity": "ent_mon_ami_ktj_llc",
   "funds": []
  },
  {
   "key": "prop_4206_4262_north_1st_avenue",
   "code": null,
   "name": "4206 - 4262 North 1st Avenue",
   "entity": "ent_ph_rhilito_crossing_jv_llc",
   "funds": []
  },
  {
   "key": "prop_2020_n_amidon_ave",
   "code": null,
   "name": "2020 N Amidon Ave",
   "entity": "ent_ma_wichita_owner_llc",
   "funds": []
  },
  {
   "key": "prop_3600_capital_avenue_sw",
   "code": null,
   "name": "3600 Capital Avenue SW",
   "entity": "ent_ma_battle_creek_llc",
   "funds": []
  },
  {
   "key": "prop_161_w_harrison_c102",
   "code": null,
   "name": "161 W Harrison #C102",
   "entity": "ent_tempo_ventures_llc",
   "funds": []
  },
  {
   "key": "prop_319_e_saint_catherine_st",
   "code": null,
   "name": "319 E Saint Catherine St.",
   "entity": "ent_beam_and_balance_llc",
   "funds": []
  },
  {
   "key": "prop_160_170_eastgate_rd",
   "code": null,
   "name": "160 - 170 Eastgate Rd",
   "entity": "ent_beam_and_balance_llc",
   "funds": []
  },
  {
   "key": "prop_6522_s_ellis_ave",
   "code": null,
   "name": "6522 S. Ellis Ave.",
   "entity": "ent_beam_and_balance_2_llc",
   "funds": []
  },
  {
   "key": "prop_11022_s_vernon_avenue",
   "code": null,
   "name": "11022 S Vernon Avenue",
   "entity": "ent_beam_and_balance_2_llc",
   "funds": []
  },
  {
   "key": "prop_120_e_clark_street",
   "code": null,
   "name": "120 E Clark Street",
   "entity": "ent_beam_and_balance_2_llc",
   "funds": []
  },
  {
   "key": "prop_3923_n_ashland_avenue",
   "code": null,
   "name": "3923 N Ashland Avenue",
   "entity": "ent_holy_key_llc",
   "funds": []
  },
  {
   "key": "prop_7423_w_archer_avenue_unit_1w",
   "code": null,
   "name": "7423 W Archer Avenue, Unit-1W",
   "entity": "ent_holy_key_llc",
   "funds": []
  },
  {
   "key": "prop_1311_1315_e_main_st_102_s_13th_ave",
   "code": null,
   "name": "1311 - 1315 E Main St / 102 S 13th Ave",
   "entity": "ent_holy_key_llc",
   "funds": []
  },
  {
   "key": "prop_1434_w_montrose",
   "code": null,
   "name": "1434 W Montrose",
   "entity": "ent_12th_street_chicago_heights_llc",
   "funds": []
  },
  {
   "key": "prop_161_w_harrison_st_unit_1106_1108",
   "code": null,
   "name": "161 W Harrison St Unit 1106 - 1108",
   "entity": "ent_anand_deepa_arla",
   "funds": []
  },
  {
   "key": "prop_233_e_13th_st_503",
   "code": null,
   "name": "233 E 13th St #503",
   "entity": "ent_anand_deepa_arla",
   "funds": []
  },
  {
   "key": "prop_4920_garden_green",
   "code": null,
   "name": "4920 Garden Green",
   "entity": "ent_ande_holdings_llc",
   "funds": []
  },
  {
   "key": "prop_227_ottawa_ave",
   "code": null,
   "name": "227 Ottawa Ave",
   "entity": "ent_ande_holdings_llc",
   "funds": []
  },
  {
   "key": "prop_3612_w_lincoln_hwy",
   "code": null,
   "name": "3612 W Lincoln Hwy",
   "entity": "ent_das_homes_llc",
   "funds": []
  },
  {
   "key": "prop_7_trafalgar",
   "code": null,
   "name": "7 Trafalgar",
   "entity": "ent_ma_trafalgar_llc",
   "funds": []
  },
  {
   "key": "prop_1998_port_edwards",
   "code": null,
   "name": "1998 Port Edwards",
   "entity": "ent_port_edwards_llc",
   "funds": []
  },
  {
   "key": "prop_216_w_madison_st",
   "code": null,
   "name": "216 W Madison St",
   "entity": "ent_mar_hvs_llc",
   "funds": []
  },
  {
   "key": "prop_4001_n_perryville_rd",
   "code": null,
   "name": "4001 N Perryville Rd",
   "entity": "ent_mar_juhi_llc",
   "funds": []
  },
  {
   "key": "prop_1800_circuit_dr",
   "code": null,
   "name": "1800 Circuit Dr",
   "entity": "ent_mar_riyan_llc",
   "funds": []
  },
  {
   "key": "prop_205_e_washington_round",
   "code": null,
   "name": "205 E Washington Round",
   "entity": "ent_mar_riyan_llc",
   "funds": []
  },
  {
   "key": "prop_1149_e_sibley_blvd",
   "code": null,
   "name": "1149 E Sibley Blvd",
   "entity": "ent_mav_madison_developments_llc",
   "funds": []
  },
  {
   "key": "prop_975_w_college_st",
   "code": null,
   "name": "975 W College St",
   "entity": "ent_mon_ami_km_llc",
   "funds": []
  },
  {
   "key": "prop_1843_j_a_cocharan_bypass",
   "code": null,
   "name": "1843 J A Cocharan Bypass",
   "entity": null,
   "funds": [
    "fund_anand_sheth"
   ]
  },
  {
   "key": "prop_1272_upper_front_st",
   "code": null,
   "name": "1272 Upper Front st",
   "entity": "ent_fqc_ny_llc",
   "funds": []
  },
  {
   "key": "prop_2314_w_route_120",
   "code": null,
   "name": "2314 W Route 120",
   "entity": "ent_mon_ami_properties_llc",
   "funds": []
  },
  {
   "key": "prop_2269_n_sheridan_rd",
   "code": null,
   "name": "2269 N Sheridan Rd",
   "entity": "ent_mon_ami_properties_llc",
   "funds": []
  },
  {
   "key": "prop_forest_view_subdivision_land",
   "code": null,
   "name": "Forest View Subdivision (Land)",
   "entity": "ent_mon_ami_properties_llc",
   "funds": []
  },
  {
   "key": "prop_tax_sale_2417_2421_sheridan_rd_land",
   "code": null,
   "name": "(Tax Sale) 2417 - 2421 Sheridan Rd. (Land)",
   "entity": "ent_mon_ami_properties_llc",
   "funds": []
  },
  {
   "key": "prop_sec_ackman_ronan_land",
   "code": null,
   "name": "SEC Ackman & Ronan (Land)",
   "entity": "ent_mon_ami_properties_llc",
   "funds": []
  },
  {
   "key": "prop_1315_prince_drive",
   "code": null,
   "name": "1315 Prince Drive",
   "entity": "ent_mon_ami_properties_llc",
   "funds": []
  },
  {
   "key": "prop_apple_valley_and_green_meadow_land",
   "code": null,
   "name": "Apple Valley and Green Meadow (Land)",
   "entity": "ent_mon_ami_realty_circle_line_investment",
   "funds": []
  },
  {
   "key": "prop_3635_3637_w_roosevelt_rd_land",
   "code": null,
   "name": "3635 - 3637 W. Roosevelt Rd (Land)",
   "entity": "ent_mon_ami_realty_circle_line_investment",
   "funds": []
  },
  {
   "key": "prop_1450_w_webster_ave_commercial_residential",
   "code": null,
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
   "key": "prop_2630_s_throop",
   "code": null,
   "name": "2630 S Throop",
   "entity": null,
   "funds": []
  },
  {
   "key": "prop_301_s_front_st",
   "code": null,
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
   "key": "prop_3680_casimer_pulaski_dr_land",
   "code": null,
   "name": "3680 Casimer Pulaski Dr. (Land)",
   "entity": "ent_mon_ami_properties_llc",
   "funds": []
  },
  {
   "key": "prop_24659_w_grasslake_rd",
   "code": null,
   "name": "24659 W Grasslake Rd",
   "entity": "ent_mon_ami_properties_llc",
   "funds": []
  },
  {
   "key": "prop_1525_nations_dr_land",
   "code": null,
   "name": "1525 Nations Dr (Land)",
   "entity": "ent_mon_ami_properties_llc",
   "funds": []
  },
  {
   "key": "prop_1545_nations_dr_land",
   "code": null,
   "name": "1545 Nations Dr (Land)",
   "entity": "ent_mon_ami_properties_llc",
   "funds": []
  },
  {
   "key": "prop_113_117_w_chicago_st",
   "code": null,
   "name": "113 - 117 W Chicago St",
   "entity": "ent_mar_shum_llc",
   "funds": []
  },
  {
   "key": "prop_16w611_mockingbird_lane_unit_102",
   "code": null,
   "name": "16W611 Mockingbird Lane Unit 102",
   "entity": "ent_mar_shum_llc",
   "funds": []
  },
  {
   "key": "prop_1922_w_47th_st_residential",
   "code": null,
   "name": "1922 W 47th St (Residential)",
   "entity": "ent_mar_shum_llc",
   "funds": []
  },
  {
   "key": "prop_1922_w_47th_street",
   "code": null,
   "name": "1922 W 47th Street",
   "entity": "ent_mar_shum_llc",
   "funds": []
  },
  {
   "key": "prop_2009_w_belmont_ave",
   "code": null,
   "name": "2009 W Belmont Ave.",
   "entity": "ent_mar_shum_llc",
   "funds": []
  },
  {
   "key": "prop_3396_i_75_business_spur",
   "code": null,
   "name": "3396 I-75 Business Spur",
   "entity": "ent_country_holding_llc",
   "funds": []
  },
  {
   "key": "prop_4547_s_union_st",
   "code": null,
   "name": "4547 S Union St",
   "entity": "ent_country_holdings_2_llc",
   "funds": []
  },
  {
   "key": "prop_4800_s_wood_st",
   "code": null,
   "name": "4800 S Wood St",
   "entity": "ent_country_holdings_2_llc",
   "funds": []
  },
  {
   "key": "prop_4800_s_wood_st_residential",
   "code": null,
   "name": "4800 S Wood St (Residential)",
   "entity": "ent_country_holdings_2_llc",
   "funds": []
  },
  {
   "key": "prop_4848_n_sheridan_rd",
   "code": null,
   "name": "4848 N Sheridan Rd",
   "entity": "ent_country_holdings_2_llc",
   "funds": []
  },
  {
   "key": "prop_6232_6238_n_broadway_ave",
   "code": null,
   "name": "6232 - 6238 N Broadway Ave",
   "entity": "ent_country_holdings_2_llc",
   "funds": []
  },
  {
   "key": "prop_4400_n_clark_st",
   "code": null,
   "name": "4400 N Clark St",
   "entity": "ent_ma_4400_n_clark_llc",
   "funds": []
  },
  {
   "key": "prop_4400_n_clark_st_residential",
   "code": null,
   "name": "4400 N Clark St (Residential)",
   "entity": "ent_ma_4400_n_clark_llc",
   "funds": []
  },
  {
   "key": "prop_2624_w_armitage_avenue",
   "code": null,
   "name": "2624 W Armitage Avenue",
   "entity": "ent_country_holdings_3_llc",
   "funds": []
  },
  {
   "key": "prop_1409_e_highway_350",
   "code": null,
   "name": "1409 E Highway 350",
   "entity": "ent_hero_sj_llc",
   "funds": []
  },
  {
   "key": "prop_14800_pulaski_rd",
   "code": null,
   "name": "14800 Pulaski Rd",
   "entity": "ent_ma_14800_pulaski_llc",
   "funds": []
  },
  {
   "key": "prop_1742_n_bissel",
   "code": null,
   "name": "1742 N Bissel",
   "entity": "ent_one_earth_holdings_llc",
   "funds": []
  },
  {
   "key": "prop_3102_belknap_beach_rd",
   "code": null,
   "name": "3102 Belknap Beach Rd",
   "entity": null,
   "funds": [
    "fund_mar_shum_llc"
   ]
  },
  {
   "key": "prop_511_south_church_st",
   "code": null,
   "name": "511 South Church St",
   "entity": "ent_511_s_church_jv_llc",
   "funds": []
  },
  {
   "key": "prop_5450_wansford_way",
   "code": null,
   "name": "5450 Wansford Way",
   "entity": "ent_charlie_from_above_llc",
   "funds": []
  },
  {
   "key": "prop_1539_west_devon_avenue",
   "code": null,
   "name": "1539 West Devon Avenue",
   "entity": "ent_facet_holdings_llc_1539_devon",
   "funds": []
  },
  {
   "key": "prop_303_e_kensington_land",
   "code": null,
   "name": "303 E Kensington + Land",
   "entity": "ent_facet_holdings_llc_kensington_llc",
   "funds": []
  },
  {
   "key": "prop_38_palazzo",
   "code": null,
   "name": "38 Palazzo",
   "entity": "ent_mon_ami_alwar_llc",
   "funds": []
  },
  {
   "key": "prop_1910_w_north_ave_unit_100",
   "code": null,
   "name": "1910 W North Ave Unit 100",
   "entity": "ent_silent_enterprises_llc",
   "funds": []
  },
  {
   "key": "prop_820_860_s_wheeling_road",
   "code": null,
   "name": "820-860 S Wheeling Road",
   "entity": "ent_silent_enterprises_llc",
   "funds": []
  },
  {
   "key": "prop_15667_15682_w_127th_st",
   "code": null,
   "name": "15667 - 15682 W. 127th St",
   "entity": "ent_silent_enterprises_llc",
   "funds": []
  },
  {
   "key": "prop_4425_w_55th_st",
   "code": null,
   "name": "4425 W 55th St",
   "entity": "ent_silent_holdings_llc",
   "funds": []
  },
  {
   "key": "prop_5720_w_cermak_road",
   "code": null,
   "name": "5720 W Cermak Road",
   "entity": "ent_silent_holdings_llc",
   "funds": []
  },
  {
   "key": "prop_4219_w_cullerton_st",
   "code": null,
   "name": "4219 W Cullerton St",
   "entity": "ent_silent_holdings_llc",
   "funds": []
  },
  {
   "key": "prop_4425_w_55th_st_residential",
   "code": null,
   "name": "4425 W 55th St - Residential",
   "entity": "ent_silent_holdings_llc",
   "funds": []
  },
  {
   "key": "prop_5720_w_cermak_rd_residential",
   "code": null,
   "name": "5720 W Cermak Rd - Residential",
   "entity": "ent_silent_holdings_llc",
   "funds": []
  }
 ]
}$fm$::jsonb;
  x jsonb; rid text; prev jsonb; links jsonb;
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

  -- 4. Properties and their owning LLC. A property with no LLC yet links straight
  --    to its fund (fundIds) and keeps the LLC blank. A property the list puts under
  --    two LLCs gets neither an LLC nor a fund until Ray confirms it.
  for x in select * from jsonb_array_elements(p->'properties') loop
    rid := null;
    select coalesce(jsonb_agg(fmap->>k), '[]'::jsonb) into links from jsonb_array_elements_text(x->'funds') k;
    select id into rid from public.records
      where table_name = 'properties'
        and (lower(data->>'masterListName') = lower(x->>'name')
             or (x->>'code' is not null and (id = x->>'code' or lower(data->>'code') = x->>'code'))
             or lower(trim(data->>'name')) = lower(x->>'name'))
      order by (lower(data->>'masterListName') = lower(x->>'name')) is true desc,
               (id = coalesce(x->>'code', '')) desc
      limit 1;
    rid := coalesce(rid, x->>'key');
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

  -- 5. Family Holdings: LLCs only for now (how its properties split is not known yet).
  delete from public.records
    where table_name = 'properties'
      and lower(trim(data->>'name')) in (select lower(v) from jsonb_array_elements_text(p->'remove') v);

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
