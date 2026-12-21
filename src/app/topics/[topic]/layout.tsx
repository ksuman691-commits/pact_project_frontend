import type { Metadata } from 'next';

export async function generateMetadata({ params }: { params: Promise<{ topic: string }> }): Promise<Metadata> {
  const topic = decodeURIComponent((await params).topic).trim();
  const title = topic ? `#${topic}` : 'Topic';
  return {
    title: `${title} pacts`,
    description: `People showing up every day for ${title} on CirclePact.`,
    // People's pacts stay out of search engines, like their profile pages (decision of 22 Nov).
    robots: { index: false, follow: true },
  };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
