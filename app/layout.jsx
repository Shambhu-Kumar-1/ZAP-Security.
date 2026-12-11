import '@mantine/core/styles.css';
import { ColorSchemeScript, MantineProvider, createTheme } from '@mantine/core';
export const metadata = {
    title: 'ZAP OWASP Web Security Scanner',
    description: 'Cloud Security Scanner powered by OWASP ZAP, Next.js, and Firestore',
};
const theme = createTheme({
    primaryColor: 'violet',
    fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
});
export default function RootLayout({ children }) {
    return (<html lang="en">
      <head>
        <ColorSchemeScript defaultColorScheme="dark"/>
      </head>
      <body style={{ margin: 0, padding: 0, backgroundColor: '#0f172a', color: '#f8fafc' }}>
        <MantineProvider theme={theme} defaultColorScheme="dark">
          {children}
        </MantineProvider>
      </body>
    </html>);
}
