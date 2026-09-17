import { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Cupid — Find Your Person',
    short_name: 'Cupid',
    description: "India's most premium dating experience.",
    start_url: '/',
    display: 'standalone',
    background_color: '#E36833',
    theme_color: '#E36833',
    orientation: 'portrait',
    icons: [
      {
        src: '/icon.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
