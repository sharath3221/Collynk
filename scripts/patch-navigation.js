/**
 * Patch React Navigation / Expo Router contexts so that rendering native Modals
 * never throws MISSING_CONTEXT_ERROR when evaluating components outside the navigation tree.
 */
const fs = require('fs');
const path = require('path');

const patches = [
  {
    file: 'node_modules/expo-router/build/react-navigation/core/NavigationStateContext.js',
    search: /exports\.NavigationStateContext = React\.createContext\(\{[\s\S]*?\}\);/,
    replace: `exports.NavigationStateContext = React.createContext({
    isDefault: true,
    getKey: () => undefined,
    setKey: () => {},
    getState: () => undefined,
    setState: () => {},
    getIsInitial: () => true,
});`
  },
  {
    file: 'node_modules/@react-navigation/core/lib/module/NavigationStateContext.js',
    search: /export const NavigationStateContext = \/\*#__PURE__\*\/React\.createContext\(\{[\s\S]*?\}\);/,
    replace: `export const NavigationStateContext = /*#__PURE__*/React.createContext({
  isDefault: true,
  getKey: () => undefined,
  setKey: () => {},
  getState: () => undefined,
  setState: () => {},
  getIsInitial: () => true
});`
  },
  {
    file: 'node_modules/expo-router/build/react-navigation/native/LinkingContext.js',
    search: /exports\.LinkingContext = React\.createContext\(\{[\s\S]*?\}\);/,
    replace: `exports.LinkingContext = React.createContext({
    options: undefined,
});`
  },
  {
    file: 'node_modules/@react-navigation/native/lib/module/LinkingContext.js',
    search: /export const LinkingContext = \/\*#__PURE__\*\/React\.createContext\(\{[\s\S]*?\}\);/,
    replace: `export const LinkingContext = /*#__PURE__*/React.createContext({
  options: undefined
});`
  },
  {
    file: 'node_modules/expo-router/build/react-navigation/native/UnhandledLinkingContext.js',
    search: /exports\.UnhandledLinkingContext = React\.createContext\(\{[\s\S]*?\}\);/,
    replace: `exports.UnhandledLinkingContext = React.createContext({
    lastUnhandledLink: undefined,
    setLastUnhandledLink: () => {},
});`
  }
];

let applied = 0;
for (const patch of patches) {
  const fullPath = path.resolve(__dirname, '..', patch.file);
  if (fs.existsSync(fullPath)) {
    let content = fs.readFileSync(fullPath, 'utf8');
    if (patch.search.test(content)) {
      content = content.replace(patch.search, patch.replace);
      fs.writeFileSync(fullPath, content, 'utf8');
      applied++;
    }
  }
}

console.log(`[patch-navigation] Successfully verified/applied ${applied} patches.`);

