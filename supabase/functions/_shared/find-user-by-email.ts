// Looks an account up by email across every page of the user list.
// `listUsers()` returns only the first 50 accounts by default, so a plain call
// silently misses everyone who signed up after the first 50.

const PAGE_SIZE = 1000;
const MAX_PAGES = 200;

interface AuthUser {
  id: string;
  email?: string | null;
}

interface AdminClient {
  auth: {
    admin: {
      listUsers: (params: { page: number; perPage: number }) => Promise<{
        data: { users: AuthUser[] } | null;
        error: { message: string } | null;
      }>;
    };
  };
}

export async function findUserByEmail(
  admin: AdminClient,
  email: string,
  pageSize: number = PAGE_SIZE,
): Promise<AuthUser | null> {
  const wanted = email.trim().toLowerCase();
  if (!wanted) return null;

  for (let page = 1; page <= MAX_PAGES; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: pageSize });
    if (error) throw new Error(`Could not look up account: ${error.message}`);
    const users = data?.users ?? [];
    const match = users.find((u) => (u.email ?? "").toLowerCase() === wanted);
    if (match) return match;
    if (users.length < pageSize) return null;
  }
  return null;
}
