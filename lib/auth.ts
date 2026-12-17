// Dummy user account for the demo.
// In a real app this would come from your backend / DB.
export const DUMMY_USER = {
  email: "dummy@gmail.com",
  password: "123456",
  playerId: "QL-10293",
  initialBalance: 1000,
};

export function verifyCredentials(email: string, password: string): boolean {
  return email.trim() === DUMMY_USER.email && password === DUMMY_USER.password;
}
