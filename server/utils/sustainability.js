import { supabase } from '../services/supabase.js';

const impactMap = {
  tops: { co2_saved_kg: 2.1, water_saved_l: 2700 },
  bottoms: { co2_saved_kg: 3.8, water_saved_l: 7000 },
  dress: { co2_saved_kg: 3.2, water_saved_l: 5000 },
  outerwear: { co2_saved_kg: 5.5, water_saved_l: 4000 },
  footwear: { co2_saved_kg: 2.8, water_saved_l: 1500 },
  accessories: { co2_saved_kg: 0.5, water_saved_l: 300 }
};

export const logSustainability = async (transactionId, category) => {
  const impact = impactMap[category] || impactMap.tops;
  await supabase
    .from('sustainability_log')
    .upsert({
      transaction_id: transactionId,
      category,
      ...impact
    }, { onConflict: 'transaction_id', ignoreDuplicates: true });
};
