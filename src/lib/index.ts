export { ContactsPlugin, CONTACTS_PLUGIN_ID, default } from "./contacts-plugin";
export {
  CONTACTS_VIEW_TYPE,
  ContactsView,
  hostMarkdownSession,
  hostVaultTags,
} from "./contacts-view";
export { VaultContacts, type ContactProblem } from "./vault-contacts";
export {
  CONTACTS_DATA_VERSION,
  DEFAULT_CONTACTS_SETTINGS,
  ContactsSettingsError,
  migrateContactsData,
  patchContactsSettings,
  type ContactsPluginData,
  type ContactsSettings,
  type ContactsSettingsPatch,
} from "./contacts-settings";
