import { supabase } from '../services/supabase.js';

export const mergeSignedTryOnUrl = (result, signedUrl) => ({
  ...result,
  result_url: signedUrl || result?.result_url || null
});

export const savedTryOnPhotoAccessError = ({ requestedPath, savedPhoto }) => {
  if (!requestedPath) return '';
  if (!savedPhoto || savedPhoto.storage_path !== requestedPath) {
    return 'Saved try-on photo was not found for this user';
  }
  return '';
};

export const hydrateTryOnResult = async (result) => {
  if (!result) return result;
  if (!result.result_path) return mergeSignedTryOnUrl(result, null);

  const { data, error } = await supabase.storage
    .from('tryon-results')
    .createSignedUrl(result.result_path, 60 * 60 * 24);
  if (error) return mergeSignedTryOnUrl(result, null);
  return mergeSignedTryOnUrl(result, data?.signedUrl);
};

export const hydrateTryOnResults = async (results = []) => Promise.all(results.map(hydrateTryOnResult));
