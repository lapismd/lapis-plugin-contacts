import { Plugin } from "@lapis-notes/api";

export const CONTACTS_PLUGIN_ID = "contacts";
export class ContactsPlugin extends Plugin {
  async onload(): Promise<void> {
    // Production registration waits for frontend review.
  }
}
export default ContactsPlugin;
