/**
 * Every string the /admin area renders. Same contract as the public
 * content modules: components stay copy-free.
 */
export const adminNav = {
  badge: "Admin",
  groups: [
    {
      label: "Inbox",
      items: [
        { label: "Overview", href: "/admin" },
        { label: "Submissions", href: "/admin/submissions" },
      ],
    },
    {
      label: "Website",
      items: [
        { label: "Pages", href: "/admin/pages" },
        { label: "Photos", href: "/admin/photos" },
        { label: "Guide", href: "/admin/guide" },
      ],
    },
    {
      label: "Account",
      items: [{ label: "Settings", href: "/admin/settings" }],
    },
  ],
  signOut: "Sign out",
  sidebar: {
    collapse: "Collapse sidebar",
    expand: "Expand sidebar",
    shortcutMac: "⌘B",
    shortcutOther: "Ctrl+B",
  },
} as const;

/** The auth shell's brand panel and phone band. */
export const adminAuthPanel = {
  eyebrow: "Admin",
} as const;

export const adminLogin = {
  title: "Sign in",
  lead: "The private area for the people who run Araz Construction Group.",
  emailLabel: "Email",
  passwordLabel: "Password",
  submit: "Sign in",
  submitting: "Signing in…",
  or: "or",
  passkey: "Sign in with a passkey",
  forgot: "Forgot your password?",
  error: "That email or password is incorrect.",
  errorEmail: "That doesn't look like an email address.",
  errorPassword: "Enter your password.",
  passkeyError: "That passkey didn't work. Try again or use your password.",
} as const;

export const adminReset = {
  setTitle: "Set your password",
  setLead:
    "Choose at least twelve characters. A password manager's suggestion is ideal.",
  passwordLabel: "New password",
  submit: "Save password",
  submitting: "Saving…",
  saved: "Password saved. You can sign in now.",
  savedCta: "Go to sign in",
  invalid: "That link has expired or was already used.",
  invalidCta: "Request a fresh link",
  samePassword: "That is already the current password. Choose a new one.",
  tooShort: "At least twelve characters, please.",
  emailInvalid: "That doesn't look like an email address.",
  requestTitle: "Reset your password",
  requestLead: "Enter your email and we'll send a link if the account exists.",
  emailLabel: "Email",
  requestSubmit: "Send reset link",
  requestSubmitting: "Sending…",
  requestSent: "If that account exists, an email is on its way.",
  requestError: "That didn't work. Try again.",
  backToLogin: "Back to sign in",
} as const;

export const adminInbox = {
  title: "Submissions",
  filtersLabel: "Filter submissions",
  unread: "Unread",
  filters: {
    all: "All",
    new: "New",
    read: "Read",
    archived: "Archived",
    spam: "Spam",
    failed: "Email failed",
  },
  empty: {
    all: {
      title: "No enquiries yet.",
      body: "New submissions from the contact form will land here.",
    },
    filtered: {
      title: "Nothing here.",
      body: "No submissions match this filter right now.",
      cta: "Clear filters",
    },
    failed: {
      title: "No failed emails.",
      body: "Every notification email has gone out.",
    },
  },
  delivery: {
    pending: "Email pending",
    sent: "Emailed",
    failed: "Email failed",
  },
  search: {
    placeholder: "Search name, email, company, or message",
    clear: "Clear search",
    searching: "Searching…",
    matchOne: "match shown",
    matchMany: "matches shown",
  },
  pagination: {
    newer: "Load newer",
    older: "Load older",
    newest: "Back to newest",
  },
  selection: {
    selectAll: "Select all shown",
    selectRow: "Select",
    selectedSuffix: "selected",
    clear: "Clear",
    markRead: "Mark read",
    markUnread: "Mark unread",
    archive: "Archive",
    unarchive: "Move to inbox",
    markSpam: "Mark as spam",
    del: "Delete",
    exportSelected: "Export selected",
    error: "That didn't work. Try again.",
  },
  bulkDeleteConfirm: {
    title: "Delete the selected submissions?",
    body: "This removes them outright. There is no undo.",
    confirm: "Delete",
    cancel: "Cancel",
  },
  range: {
    label: "Date range",
    presets: {
      today: "Today",
      "7d": "Last 7 days",
      "30d": "Last 30 days",
      month: "This month",
      all: "All time",
    },
  },
  exportCsv: {
    button: "Export CSV",
  },
} as const;

export const adminSubmission = {
  fields: {
    name: "Name",
    email: "Email",
    phone: "Phone",
    company: "Company",
    services: "Project types",
    stage: "Project stage",
    message: "Message",
    received: "Received",
    delivery: "Notification email",
  },
  actions: {
    reply: "Reply by email",
    markRead: "Mark as read",
    markUnread: "Mark as unread",
    archive: "Archive",
    unarchive: "Move to inbox",
    markSpam: "Mark as spam",
    notSpam: "Not spam",
    del: "Delete",
    resend: "Send the email again",
    resending: "Sending…",
    back: "Back to submissions",
    menu: "Actions",
    error: "That didn't work. Try again.",
  },
  deleteConfirm: {
    title: "Delete this submission?",
    body: "This removes the enquiry outright. There is no undo.",
    confirm: "Delete submission",
    cancel: "Cancel",
  },
  nav: {
    newer: "Newer",
    older: "Older",
  },
  replySubject: "Re: your enquiry to Araz Construction Group",
} as const;

export const adminSettings = {
  title: "Settings",
  profile: {
    title: "Profile",
    lead: "How your name appears across the admin area.",
    nameLabel: "Display name",
    submit: "Save name",
    submitting: "Saving…",
    success: "Name updated.",
    error: "That didn't work. Try again.",
    errorInvalid: "Enter a name of no more than eighty characters.",
  },
  password: {
    title: "Change password",
    currentLabel: "Current password",
    newLabel: "New password",
    submit: "Update password",
    submitting: "Updating…",
    success: "Password updated. Other sessions were signed out.",
    error: "That didn't work. Try again.",
    errorCurrent: "The current password is incorrect.",
    errorSame:
      "The new password matches the current one. Choose a different password.",
    errorTooShort: "The new password needs at least twelve characters.",
  },
  passkeys: {
    title: "Passkeys",
    lead: "A passkey signs you in with your fingerprint, face, or device PIN. Add one on each device you use.",
    nudge: "No passkeys yet. Add one to skip the password next time.",
    add: "Add a passkey",
    adding: "Waiting for your device…",
    nameLabel: "Passkey name",
    namePrompt: "Something like Reza's MacBook or Dylan's iPhone.",
    rename: "Rename",
    renameTitle: "Rename passkey",
    renameSave: "Save",
    renameCancel: "Cancel",
    remove: "Remove",
    unnamed: "Passkey",
    error: "That didn't work. Try again.",
    loadError: "Couldn't load passkeys. Reload the page to retry.",
  },
  sessions: {
    title: "Active sessions",
    lead: "Everywhere this account is signed in. Sessions keep no device details by design, so go by the times.",
    current: "This device",
    signedIn: "Signed in",
    lastActive: "Last active",
    revoke: "Sign out",
    revoking: "Signing out…",
    revokeOthers: "Sign out everywhere else",
    revokingOthers: "Signing out…",
    error: "That didn't work. Try again.",
    loadError: "Couldn't load sessions. Reload the page to retry.",
  },
} as const;

export const adminDates = {
  justNow: "just now",
} as const;

export const adminError = {
  title: "Something went sideways.",
  body: "The error is logged. Try again, and if it keeps happening tell whoever maintains the site.",
  retry: "Try again",
} as const;

export const adminPasswordField = {
  show: "Show password",
} as const;

export const adminStrength = {
  label: "Password strength",
  tooShort: "Too short",
  weak: "Weak",
  fair: "Fair",
  good: "Good",
  strong: "Strong",
} as const;

export type AdminAvatarEntry =
  | { kind: "photo"; src: string; alt: string }
  | { kind: "mask"; src: string; alt: string };

/**
 * Identity marks for the admin accounts. An explicit map because the seeded
 * names don't align with the team roster ("Reza" vs "G. Reza Ghasemi").
 * Lowercase keys; AdminAvatar lowercases its lookups. Mask entries are black
 * plus alpha, painted with the foreground token like the partner strip.
 */
export const adminAvatars: Record<string, AdminAvatarEntry> = {
  "reza@arazconstructiongroup.com": {
    kind: "photo",
    src: "/images/team/reza-ghasemi.avif",
    alt: "G. Reza Ghasemi",
  },
  "dylan@arazconstructiongroup.com": {
    kind: "photo",
    src: "/images/team/dylan-hughes.avif",
    alt: "Dylan Hughes",
  },
  "teamperseustudio@gmail.com": {
    kind: "mask",
    src: "/images/admin/perseus-logo.avif",
    alt: "Perseus Studio",
  },
};

export const adminNotFound = {
  title: "That page isn't here.",
  body: "The submission may have been deleted, or the link is wrong.",
  cta: "Back to submissions",
} as const;

export const adminOverview = {
  title: "Overview",
  tiles: {
    newCount: "New enquiries",
    week: "Last 7 days",
    failed: "Failed emails",
    // Composed as "up 2 on the week before" / "level with the week before".
    weekDelta: {
      up: "up",
      down: "down",
      tail: "on the week before",
      flat: "level with the week before",
    },
  },
  latest: {
    title: "Latest submissions",
    viewAll: "Open the inbox",
    empty: "New submissions from the contact form will land here.",
  },
  team: {
    title: "Team",
    lastSeen: "Last signed in",
    never: "No recent sign-ins",
  },
} as const;

export const adminPalette = {
  buttonLabel: "Search and commands",
  shortcutMac: "⌘K",
  shortcutOther: "Ctrl+K",
  placeholder: "Type a command or search submissions",
  empty: "Nothing matches.",
  searching: "Searching…",
  groups: {
    pages: "Pages",
    views: "Inbox views",
    actions: "Actions",
    results: "Submissions",
  },
  searchInbox: "Search the inbox for",
  toggleTheme: "Toggle light or dark",
} as const;

/** Why a page can't have the address someone typed. */
export const adminAddress = {
  shape:
    "Use small letters, numbers and hyphens, in one to three parts, like /areas/irvine.",
  reserved: "The site already uses that address. Try another one.",
  taken: "Another live page already has that address.",
  divisionLevel:
    "Addresses right below /services belong to the divisions. Put the page one level lower, like /services/energy-infrastructure/ev-charging.",
  noDivision: "There is no division at that address, so nothing can sit below it.",
} as const;

/** The Pages list, its dialogs and the New page form. */
export const adminPages = {
  untitled: "Untitled page",
  title: "Pages",
  lead: "Nobody sees a page until you publish it. The pages the site started with, such as Home and About, join this list later.",
  tabsLabel: "Show pages by status",
  tabs: {
    all: "All",
    live: "Live",
    drafts: "Drafts",
    deleted: "Deleted",
  },
  search: {
    label: "Search pages",
    submit: "Search",
    clear: "Clear search",
  },
  empty: {
    all: "No pages yet. Start with New page.",
    filtered: "No pages match this view.",
  },
  status: {
    draft: "Draft",
    live: "Live",
    changed: "Live, unpublished changes",
    deleted: "Deleted",
  },
  changed: "changed",
  by: "by",
  edit: "Edit",
  view: "View",
  more: "More for",
  copy: "Copy",
  offline: "Take offline",
  del: "Delete",
  restore: "Restore",
  offlineConfirm: {
    title: "Take this page offline?",
    body: "Visitors can no longer open it. It stays here as a draft that you can publish again.",
    confirm: "Take offline",
  },
  deleteConfirm: {
    title: "Delete this page?",
    body: "It moves to the Deleted tab, where you can restore it. If it is live, it goes offline too.",
    confirm: "Delete page",
  },
  cancel: "Cancel",
  working: "Working on it…",
  linkedFrom: "These live pages link to it. Their links will stop working unless you send visitors somewhere else:",
  forward: {
    label: "Send visitors to",
    hint: "Optional. Anyone who opens the old address lands on this page instead.",
    problem:
      "Choose a page that is live on this site, or leave this empty.",
  },
  restored: "Restored. It is a draft again.",
  slow: "Done. Visitors may still see the old page for a few minutes.",
  error: "That didn't work. Try again.",
  new: {
    title: "New page",
    start: {
      label: "What do you want to start with?",
      options: {
        blank: "Blank page",
        service: "Service page",
        city: "City page",
        copy: "Copy of a page",
      },
    },
    hints: {
      blank: "A heading and a text. You add the rest.",
      service: "One service under a division, with empty sections ready to fill.",
      city: "One city or area you work in, with empty sections ready to fill.",
      copy: "The same sections, words and photos as a page you already made.",
    },
    division: {
      label: "Division",
      placeholder: "Choose a division",
      problem: "Choose the division this service belongs to.",
    },
    copyFrom: {
      label: "Page to copy",
      placeholder: "Choose a page",
      problem: "Choose the page to copy.",
    },
    copySuffix: "(copy)",
    name: {
      label: "Title",
      hint: "The large heading at the top of the page.",
      problem: "Give the page a title.",
    },
    path: {
      label: "Address",
      hint: "It follows the title until you change it.",
    },
    submit: "Create page",
    submitting: "Creating the page…",
    error: "That didn't work. Try again.",
  },
} as const;

/** The page editor. Names of sections and fields are in lib/cms/sections.ts. */
export const adminEditor = {
  back: "Pages",
  status: {
    saved: "Draft saved",
    saving: "Saving",
    retrying: "Not saved, trying again",
    changed: "Not saved",
    invalid: "Not saved",
    deleted: "Not saved",
  },
  changed: {
    by: "saved this page in another window.",
    hint: "What you typed here isn't saved yet. Using your version replaces the other one. Loading the other one drops what you typed.",
    mine: "Use my version",
    theirs: "Load the other version",
  },
  invalid:
    "The page may have become too long to save. Undo your last change and it saves again.",
  deleted:
    "This page was deleted in another window. Restore it in the Pages list, then change something here to save it.",
  preview: "Preview",
  frame: { title: "Preview of the draft", desktop: "Desktop", phone: "Phone" },
  tabs: {
    label: "What to edit",
    sections: "Sections",
    page: "Page settings",
    history: "History",
  },
  publish: {
    button: "Publish",
    busy: "Publishing",
    slow: "Published. It can take a minute to show.",
    view: "View live page",
    problems:
      "Not published yet. Each line takes you to the place that needs something:",
    live: "Published. Some links won't work until the pages they go to are live too:",
    unsaved:
      "Not published, because your last change isn't saved yet. Try again when it says Draft saved.",
    changed: "Not published, because this page was changed in another window.",
    hide: "Hide this message",
    where: { page: "Page settings", sections: "Sections" },
    discard: {
      button: "Discard changes",
      title: "Discard your changes?",
      body: "The draft goes back to what visitors see now. There is no undo.",
    },
  },
  replace: {
    changed:
      "This page was changed in another window. Reload it, then try again.",
  },
  history: {
    lead: "The page as it was each time it was published. Bringing one back changes your draft, not the live page.",
    empty:
      "Nothing here yet. Each time you publish, the page is kept here as it was.",
    version: "Version",
    by: "by",
    look: "Look at it",
    back: "Bring back as draft",
    confirm: "Bring back",
    body: "It replaces the draft you have now, and there is no undo. Visitors see no difference until you publish.",
  },
  section: {
    add: "Add section",
    addLead: "The new section goes below the one you have open.",
    unknown: "Section from a newer version",
    hidden: "Hidden",
    hide: "Hide",
    show: "Show",
  },
  item: {
    move: "Move",
    up: "up",
    down: "down",
    duplicate: "Duplicate",
    remove: "Remove",
    add: "Add",
    to: "to",
  },
  removeConfirm: {
    title: "Remove",
    body: "What is in it goes too. There is no undo.",
    confirm: "Remove",
    cancel: "Cancel",
  },
  anchor: {
    label: "Jump link name",
    hint: "Lets a link open the page at this section. With the name team, the link ends in #team.",
  },
  field: {
    optional: "Optional",
    full: "This field is full.",
    paragraphs: "Press Enter to start a new paragraph.",
  },
  link: {
    words: "Words people click",
    href: "Where it goes",
    hint: "Choose a page of this site, or type a web address, an email address or a phone number.",
  },
  text: {
    bold: "Bold",
    italic: "Italic",
    link: "Link",
    heading: "Heading",
    list: "List",
    sample: "text",
    addLink: "Add link",
  },
  photo: {
    choose: "Choose photo",
    change: "Change photo",
    remove: "Remove photo",
    description: "What the photo shows",
    side: "Part to keep in view",
    sides: {
      center: "Center",
      top: "Top",
      bottom: "Bottom",
      left: "Left",
      right: "Right",
    },
    dialog: "Choose a photo",
  },
  page: {
    title: "Title for Google",
    titleHint: "It follows the main heading until you change it here.",
    path: "Address",
    pathHint:
      "If you change the address of a live page, the old one sends visitors to the new one.",
    description: "Description for Google",
    descriptionHint:
      "A sentence or two about this page. Google often shows it under the title.",
    noindex: "Hide from Google",
    noindexHint: "The page still opens for anyone who has its address.",
  },
} as const;

/** The Photos page. The page editor shows the uploader's words too. */
export const adminPhotos = {
  title: "Photos",
  lead: "Add photos here, then choose them on any page. The description tells Google, and people who can't see the photo, what it shows.",
  upload: {
    label: "Add photos from this device",
    hint: "You can choose several at once. Large photos are made smaller for you.",
    progress: "Adding photo",
    of: "of",
    addedOne: "photo added.",
    addedMany: "photos added.",
    off: "Photos can't be added yet, because the photo store isn't connected.",
  },
  refused: {
    heic: "this is an iPhone HEIC file that this browser can't open. Export it from Photos or Preview as a JPEG and add that.",
    unreadable: "this can't be opened as a photo. The file may be damaged.",
    tooDetailed:
      "this has too much fine detail to load quickly on the site. Crop it, or choose a calmer photo.",
    tooBig: "this file is too large to send. Save a smaller copy and add that.",
    noStore: "the photo store isn't connected yet.",
    signedOut: "you are signed out. Sign in again, then add this photo.",
    failed: "this didn't go through. Check your connection and try again.",
  },
  search: {
    placeholder: "Search photos by description",
    matchOne: "photo shown",
    matchMany: "photos shown",
  },
  yours: {
    title: "Your photos",
    empty: "No photos added yet.",
  },
  site: {
    title: "Photos that came with the site",
    lead: "You can use these on any page too. They can't be deleted.",
  },
  description: {
    label: "Description",
    save: "Save",
    saved: "Saved.",
    error: "That didn't save. Try again.",
  },
  soft: "May look soft in wide sections.",
  usedOn: "Used on",
  deletedPage: "(deleted)",
  inHistory: "An earlier version of a page uses it.",
  del: "Delete",
  deleteConfirm: {
    title: "Delete this photo?",
    body: "This removes it outright. There is no undo.",
    confirm: "Delete photo",
    cancel: "Cancel",
  },
  nowInUse: "A page uses that photo now, so it was kept.",
  error: "That didn't work. Try again.",
} as const;

/** How to do the main tasks. Takes its words from the buttons it names. */
export const adminGuide = {
  title: "Guide",
  lead: "How to run the website from here. Words in bold are written on the buttons and tabs you need.",
  parts: [
    {
      title: "Make a page",
      text: `1. Open **${adminPages.title}** in the menu and press **${adminPages.new.title}**.
2. Choose what to start with. For a service page, choose its division too.
3. Type the title. The address follows it until you change it.
4. Press **${adminPages.new.submit}**. The editor opens. Nobody else sees the page until you publish it.

Give every city page something that is only true for that city, such as work you did there. Pages that only swap the name of the city can hurt the site on Google.`,
    },
    {
      title: "Change words and photos",
      text: `1. Open **${adminPages.title}** and press **${adminPages.edit}** beside the page.
2. Press a section in the list, or click it in the preview. Its form opens.
3. Type your changes. They save by themselves. Wait for "${adminEditor.status.saved}" at the top before you close the window.
4. Press **${adminEditor.section.add}** to put a new section below the open one. The arrows move a section. Open one to find **${adminEditor.item.duplicate}**, **${adminEditor.section.hide}** and **${adminEditor.item.remove}**.
5. Open **${adminEditor.tabs.page}** for the address, the words Google shows, and **${adminEditor.page.noindex}**.`,
    },
    {
      title: "Add photos",
      text: `1. Open **${adminPhotos.title}** in the menu and choose files under **${adminPhotos.upload.label}**.
2. Describe what each photo shows and press **${adminPhotos.description.save}**.
3. In the editor, press **${adminEditor.photo.choose}** or **${adminEditor.photo.change}** and pick the photo by its description.

Add photos from your computer yourself. The Claude extension isn't reliable at sending files. Once a photo is here, the extension can pick it by its description.`,
    },
    {
      title: "Publish",
      text: `1. In the editor, press **${adminEditor.preview}** to see the draft as a page of its own. Only people who can sign in here can open it.
2. Press **${adminEditor.publish.button}**. If something is missing, a list says what. Press a line to go to that field, fill it in, and publish again.
3. When the top says "${adminPages.status.live}", press **${adminEditor.publish.view}** to check the page.`,
    },
    {
      title: "Go back",
      text: `To drop what you changed since you last published, press **${adminEditor.publish.discard.button}** in the editor.

To return to an older version:

1. Open **${adminEditor.tabs.history}** in the editor and press **${adminEditor.history.look}** to see a version.
2. Press **${adminEditor.history.back}**. It replaces the draft you have now.
3. Press **${adminEditor.publish.button}** to put it online. Visitors see no difference until then.`,
    },
    {
      title: "Take a page offline or delete it",
      text: `1. Open **${adminPages.title}** and press the three dots beside the page.
2. Press **${adminPages.offline}** to close the page to visitors and keep it as a draft, or **${adminPages.del}** to move it to the **${adminPages.tabs.deleted}** tab. **${adminPages.restore}** brings it back from there as a draft.
3. If the page was live, you can choose another page under "${adminPages.forward.label}". Anyone who opens the old address lands on that one.`,
    },
  ],
} as const;

/** What still keeps a page from going live. The field's name comes first. */
export const adminProblems = {
  empty: "fill this in.",
  photo: "choose a photo.",
  photoAlt: "describe what the photo shows.",
  linkWords: "write the words people click.",
  link: "use a page on this site, an https web address, an email address or a ten-digit phone number.",
  linkInText: "a link in this text won't work. Check where it goes.",
  video: "paste the link of a YouTube or Vimeo video.",
  list: "add at least one.",
  section: "This section is empty. Add something to it, or hide it.",
  sections: "Add at least one section below the page heading.",
  anchor: "Jump link name: use small letters, numbers and hyphens.",
  anchorTaken: "Jump link name: another section already has this one.",
  seoTitle: "Title for Google: fill this in.",
  seoDescription: "Description for Google: write a sentence or two.",
  notLive: "isn't live, so this link won't work yet.",
} as const;

export const adminExport = {
  // CSV column headers, mirroring adminSubmission.fields where one exists.
  columns: {
    id: "ID",
    received: "Received",
    name: "Name",
    email: "Email",
    phone: "Phone",
    company: "Company",
    services: "Project types",
    stage: "Project stage",
    message: "Message",
    status: "Status",
    delivery: "Notification email",
    deliveryError: "Delivery error",
    deliveredAt: "Delivered",
    updated: "Updated",
  },
} as const;
