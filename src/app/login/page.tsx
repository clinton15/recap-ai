import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LoginForm } from "@/components/login-form";

type LoginPageProps = {
  searchParams: {
    error?: string;
  };
};

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-2 text-center">
          <CardTitle className="text-2xl">Recap</CardTitle>
          <CardDescription>
            Sign in with a magic link to log interviews and track what to study
            next.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {searchParams.error && (
            <p className="rounded-md bg-red-50 px-3 py-2 text-center text-sm text-red-700">
              Could not complete sign-in. Please try again.
            </p>
          )}
          <LoginForm />
        </CardContent>
      </Card>
    </main>
  );
}
