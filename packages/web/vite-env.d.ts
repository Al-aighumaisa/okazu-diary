interface ImportMetaEnv {
  readonly VITE_OKAZU_DIARY_WEB_ALLOWED_DIDS?: string;
  readonly VITE_OKAZU_DIARY_WEB_PLC?: string;
  readonly VITE_OKAZU_DIARY_WEB_BSKY_CDN?: string;
}

declare module '*.svg?react' {
  const component: import('react').FunctionComponent<
    import('react').SVGAttributes<SVGSVGElement>
  >;
  export default component;
}
