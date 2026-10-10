import React, { useEffect } from 'react';
import { Platform, View, Text, StyleSheet } from 'react-native';

interface SEOHeadProps {
  title: string;
  description?: string;
  canonicalPath?: string;
  image?: string;
  type?: 'website' | 'article';
  h1?: string;
  h2?: string;
  jsonLd?: Record<string, any>;
  replaceBrowserUrl?: string; // e.g. update address bar to clean slug
}

const DOMAIN = 'https://aaskitt.com';

export default function SEOHead({
  title,
  description = 'Aaskitt - Connect with people nearby, discover local discussions, community groups, and campus marketplace.',
  canonicalPath,
  image = 'https://aaskitt.com/assets/icon.png',
  type = 'website',
  h1,
  h2,
  jsonLd,
  replaceBrowserUrl,
}: SEOHeadProps) {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;

    // 1. Page Title
    const fullTitle = title.includes('Aaskitt') ? title : `${title} | Aaskitt`;
    document.title = fullTitle;

    // Helper: update or insert <meta>
    const setMeta = (attribute: 'name' | 'property', attrValue: string, contentValue: string) => {
      let element = document.querySelector(`meta[${attribute}="${attrValue}"]`) as HTMLMetaElement | null;
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attribute, attrValue);
        document.head.appendChild(element);
      }
      element.setAttribute('content', contentValue);
    };

    // Helper: update or insert <link rel="...">
    const setLink = (rel: string, href: string) => {
      let element = document.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
      if (!element) {
        element = document.createElement('link');
        element.setAttribute('rel', rel);
        document.head.appendChild(element);
      }
      element.setAttribute('href', href);
    };

    const canonicalUrl = canonicalPath
      ? (canonicalPath.startsWith('http') ? canonicalPath : `${DOMAIN}${canonicalPath.startsWith('/') ? '' : '/'}${canonicalPath}`)
      : (typeof window !== 'undefined' ? window.location.href : DOMAIN);

    // 2. Standard Meta Tags
    setMeta('name', 'description', description);
    setLink('canonical', canonicalUrl);

    // 3. OpenGraph Tags
    setMeta('property', 'og:title', fullTitle);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:url', canonicalUrl);
    setMeta('property', 'og:image', image);
    setMeta('property', 'og:type', type);
    setMeta('property', 'og:site_name', 'Aaskitt');

    // 4. Twitter Tags
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:title', fullTitle);
    setMeta('name', 'twitter:description', description);
    setMeta('name', 'twitter:image', image);

    // 5. JSON-LD Structured Data
    if (jsonLd) {
      let script = document.getElementById('seo-jsonld') as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement('script');
        script.id = 'seo-jsonld';
        script.type = 'application/ld+json';
        document.head.appendChild(script);
      }
      script.textContent = JSON.stringify(jsonLd);
    }

    // 6. Smooth address bar rewrite if clean slug is available
    if (replaceBrowserUrl && typeof window !== 'undefined' && window.history && window.history.replaceState) {
      const currentPath = window.location.pathname;
      const targetPath = replaceBrowserUrl.startsWith('/') ? replaceBrowserUrl : `/${replaceBrowserUrl}`;
      if (currentPath !== targetPath) {
        window.history.replaceState(null, '', targetPath);
      }
    }
  }, [title, description, canonicalPath, image, type, jsonLd, replaceBrowserUrl]);

  // Semantic H1 and H2 rendered for web crawlability (visually hidden so React Native styling is not affected)
  if (Platform.OS === 'web' && (h1 || h2)) {
    return (
      <View style={styles.srOnly} accessibilityElementsHidden={false} importantForAccessibility="yes">
        {h1 ? <Text style={styles.semanticText} accessibilityRole="header">{h1}</Text> : null}
        {h2 ? <Text style={styles.semanticText} accessibilityRole="header">{h2}</Text> : null}
      </View>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  srOnly: {
    position: 'absolute',
    width: 1,
    height: 1,
    padding: 0,
    margin: -1,
    overflow: 'hidden',
    opacity: 0.001,
  },
  semanticText: {
    fontSize: 12,
    color: '#000',
  },
});
