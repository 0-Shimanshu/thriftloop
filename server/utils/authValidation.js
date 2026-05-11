export const MIN_PASSWORD_LENGTH = 8;

export const validateRegistrationInput = ({ email, password, name } = {}) => {
  if (!email || !password || !name) {
    return { ok: false, message: 'Email, password, and name are required' };
  }

  if (String(password).length < MIN_PASSWORD_LENGTH) {
    return { ok: false, message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` };
  }

  return { ok: true };
};
