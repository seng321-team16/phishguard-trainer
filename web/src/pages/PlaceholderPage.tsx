import type { ReactNode } from 'react';
import { Card } from '../components/Card';
import { PageTitle, useDocumentTitle } from '../components/PageTitle';

interface PlaceholderPageProps {
  /** Screen identifier of the user-flow document, for example `SCR-07`. */
  screenId: string;
  title: string;
  children?: ReactNode;
}

/**
 * Stands in for a screen whose feature task comes later. It gives the route, the page
 * title and the frame; the feature task replaces the content.
 */
export function PlaceholderPage({ screenId, title, children }: PlaceholderPageProps) {
  useDocumentTitle(title);

  return (
    <div data-screen={screenId} style={{ display: 'contents' }}>
      <PageTitle>{title}</PageTitle>
      <Card>
        <p>This screen is not available yet.</p>
        {children}
      </Card>
    </div>
  );
}
