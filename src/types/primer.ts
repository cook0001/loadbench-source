export type PrimerPocketSize =
  | 'small_rifle'
  | 'large_rifle'
  | 'small_pistol'
  | 'large_pistol'
  | 'bmg_50';

export type PrimerCategory =
  | 'standard'
  | 'magnum'
  | 'match_standard'
  | 'match_magnum';

export interface PrimerSpec {
  id: string;
  name: string;
  manufacturer: string;
  pocket_size: PrimerPocketSize;
  category: PrimerCategory;
  is_magnum: boolean;
  brisance_rating: number;
  initial_pressure_bar: number;
  cup_thickness_in: number;
  gas_volume_cm3: number;
  flash_temp_k: number;
  description: string;
}
