import { SearchX } from "lucide-react";
import { Layout } from "../components/Layout";
import { ButtonLink, EmptyState } from "../components/ui";

export function NotFoundPage() {
  return (
    <Layout>
      <div className="mx-auto max-w-[760px] px-4 py-20 sm:px-6">
        <div className="panel">
          <EmptyState
            icon={SearchX}
            title="This page does not exist"
            action={
              <div className="flex flex-wrap justify-center gap-3">
                <ButtonLink to="/" variant="primary">Go to the home page</ButtonLink>
                <ButtonLink to="/app/scanner" variant="secondary">Check a link</ButtonLink>
              </div>
            }
          >
            The address may be mistyped, or the page may have moved.
          </EmptyState>
        </div>
      </div>
    </Layout>
  );
}
