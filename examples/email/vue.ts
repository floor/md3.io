// Vue: material/vue wraps the same elements, and material-addons/vue the avatar.
import { computed, defineComponent, nextTick, reactive, ref } from "vue";
import {
  MButton, MCheckbox, MChip, MChips, MDialog, MNavigationDrawer, MNavigationDrawerItem, MExtendedFab, MIconButton,
  MNavigationRail, MNavigationRailItem, MSearch, MSnackbar, MTextField, MAppBar,
} from "material/vue";
import { MAvatar } from "material-addons/vue";
import {
  ARCHIVE_LABEL, ATTACHMENTS_LABEL, BACK_LABEL, CHIPS_LABEL, CLEAR_LABEL, COMPOSE_HEADLINE, DELETE_LABEL, EMPTY_DETAIL,
  FOLDERS, LABELS, MENU_LABEL, RAIL_LABEL, REPLY_ALL_LABEL, ROWS_LABEL, SEARCH_PLACEHOLDER, SENT_TEXT, STAR_LABEL,
  archiveChecked, archiveOpen, anyArchiveable, archiveable, attachmentCountText, badgeFor, canSend, clearChecked, closeCompose,
  closeDrawer, deleteChecked, deleteOpen, emptyText, findMessage, captureFocus, focusHeading, focusList, focusRow,
  folderName, goBack, groupedMessages, icons, initialState, initialsOf, mailbox, openCompose, openDrawer, openMessage,
  replyAllToOpen, replyToOpen, selectLabel, selectionText, sendDraft, setFolder, setLabel, setQuery, toggleChecked, toggleStar,
  type FolderId, type MailState, type Message,
} from "./shared";

const messages = mailbox();

export default defineComponent({
  components: {
    MAvatar, MButton, MCheckbox, MChip, MChips, MDialog, MNavigationDrawer, MNavigationDrawerItem, MExtendedFab, MIconButton,
    MNavigationRail, MNavigationRailItem, MSearch, MSnackbar, MTextField, MAppBar,
  },
  setup() {
    const s = reactive<MailState>(initialState());
    const dialog = ref<{ element: HTMLElement & { show(): void; close(): void } } | null>(null);
    const snackbar = ref<{ element: HTMLElement & { show(): void } } | null>(null);

    // Mutations (star, archive, delete, send) change the mailbox; tick re-reads it.
    const tick = ref(0);
    const update = (fn: () => void) => {
      fn();
      tick.value++;
    };
    const showDialog = (fn: () => void) => {
      fn();
      dialog.value?.element.show();
    };
    const open = computed(() => (tick.value, findMessage(messages, s.open)));
    const groups = computed(() => (tick.value, groupedMessages(messages, s)));
    // Bound through a tick-keyed computed: a plain badgeFor() call references only the
    // module-level mailbox, which the template compiler treats as non-reactive and
    // would never patch again.
    const badges = computed(() => (tick.value, Object.fromEntries(FOLDERS.map((f) => [f.id, badgeFor(messages, f.id)]))));
    const sendDisabled = computed(() => !canSend(s.draft));

    // Focus moves after the re-render: to the heading on open, back to the row on
    // Back, to the list when the open message leaves.
    const openRow = async (m: Message) => {
      update(() => openMessage(s, messages, m.id));
      await nextTick();
      focusHeading();
    };
    const back = async () => {
      const id = s.open;
      goBack(s);
      await nextTick();
      if (id) focusRow(id);
    };
    const closeOpenMessage = async (fn: (s: MailState, messages: Message[]) => void) => {
      update(() => fn(s, messages));
      await nextTick();
      focusList();
    };
    // When the focused control can leave the DOM (a row unstarred out of Starred, an
    // emptied selection bar), focus moves to its twin, its neighbour, or the list.
    const act = async (fn: () => void) => {
      const restore = captureFocus();
      fn();
      await nextTick();
      restore();
    };

    return {
      s, dialog, snackbar, open, groups, badges, sendDisabled, update, showDialog,
      openRow, back,
      messages, FOLDERS, LABELS, icons,
      RAIL_LABEL, CHIPS_LABEL, ROWS_LABEL, SEARCH_PLACEHOLDER, SENT_TEXT, STAR_LABEL,
      ARCHIVE_LABEL, ATTACHMENTS_LABEL, BACK_LABEL, CLEAR_LABEL, COMPOSE_HEADLINE, DELETE_LABEL, EMPTY_DETAIL,
      MENU_LABEL, REPLY_ALL_LABEL,
      emptyText, selectLabel, selectionText, anyArchiveable, archiveable,
      attachmentCountText, folderName, initialsOf,
      showDrawer: () => openDrawer(s),
      hideDrawer: () => closeDrawer(s),
      onRail: (e: CustomEvent<{ value: string }>) => setFolder(s, e.detail.value as FolderId),
      onQuery: (e: CustomEvent<{ value: string }>) => setQuery(s, messages, e.detail.value),
      onLabel: (e: CustomEvent<{ value: string | null }>) => setLabel(s, messages, e.detail.value ?? null),
      check: (m: Message) => toggleChecked(s, m.id),
      star: (m: Message) => act(() => update(() => toggleStar(s, messages, m.id))),
      clear: () => act(() => clearChecked(s)),
      archiveSelection: () => act(() => update(() => archiveChecked(s, messages))),
      deleteSelection: () => act(() => update(() => deleteChecked(s, messages))),
      reply: () => showDialog(() => replyToOpen(s, messages)),
      replyAll: () => showDialog(() => replyAllToOpen(s, messages)),
      archiveOpenMessage: () => closeOpenMessage(archiveOpen),
      deleteOpenMessage: () => closeOpenMessage(deleteOpen),
      compose: () => showDialog(() => openCompose(s)),
      cancelCompose: () => {
        closeCompose(s);
        dialog.value?.element.close();
      },
      closeCompose: () => closeCompose(s),
      send: () => update(() => {
        sendDraft(s, messages);
        dialog.value?.element.close();
        snackbar.value?.element.show();
      }),
    };
  },
  template: `
    <section class="mail" :data-reading="String(s.reading)">
      <MNavigationRail :aria-label="RAIL_LABEL" :value="s.folder" @change="onRail">
        <MNavigationRailItem v-for="f in FOLDERS" :key="f.id" :value="f.id" :label="f.label" :icon="f.icon"
          :selected-icon="f.activeIcon" :badge="badges[f.id]?.badge" :badge-label="badges[f.id]?.label" />
      </MNavigationRail>
      <MNavigationDrawer class="mail__drawer" modal :headline="RAIL_LABEL" :value="s.folder" :open="s.drawer"
        @close="hideDrawer" @change="onRail">
        <MNavigationDrawerItem v-for="f in FOLDERS" :key="f.id" :value="f.id" :label="f.label" :icon="f.icon"
          :selected-icon="f.activeIcon" :badge="badges[f.id]?.badge" />
      </MNavigationDrawer>
      <div class="mail__main">
        <div class="mail__list-pane">
          <MAppBar class="mail__bar" :headline="folderName(s.folder)" no-scroll>
            <template #leading>
              <MIconButton class="mail__menu" :icon="icons.menu" :aria-label="MENU_LABEL" @click="showDrawer" />
            </template>
          </MAppBar>
          <header class="mail__top">
            <MSearch :placeholder="SEARCH_PLACEHOLDER" no-expand-on-focus full-width @input="onQuery" />
            <MChips :aria-label="CHIPS_LABEL" selection="single" @change="onLabel">
              <MChip v-for="l in LABELS" :key="l.id" :value="l.id" :label="l.label" />
            </MChips>
          </header>
          <div class="mail__selection">
            <template v-if="s.checked.length">
              <MIconButton :icon="icons.close" :aria-label="CLEAR_LABEL" @click="clear" />
              <span class="mail__selection-count mtrl-label-large">{{ selectionText(s.checked.length) }}</span>
              <!-- Archive only where it can act: the selection holds an unarchived inbox message. -->
              <MIconButton v-if="anyArchiveable(messages, s.checked)" :icon="icons.archive" :aria-label="ARCHIVE_LABEL" @click="archiveSelection" />
              <MIconButton :icon="icons.delete" :aria-label="DELETE_LABEL" @click="deleteSelection" />
            </template>
          </div>
          <ul class="mail__rows" :aria-label="ROWS_LABEL" tabindex="-1">
            <li v-if="!groups.length" class="mail__empty mtrl-body-medium">{{ emptyText(s) }}</li>
            <template v-for="g in groups" :key="g.label">
              <li class="mail__day mtrl-label-medium">{{ g.label }}</li>
              <li v-for="m in g.messages" :key="m.id" class="mail-row" :data-id="m.id"
                :data-unread="m.unread || undefined" :data-open="s.open === m.id || undefined">
                <MCheckbox class="mail-row__check" :aria-label="selectLabel(m)" :checked="s.checked.includes(m.id)" @change="check(m)" />
                <MAvatar class="mail-row__avatar" variant="text" size="medium" :text="initialsOf(m.from)" decorative />
                <button type="button" class="mail-row__open" :aria-pressed="s.open === m.id" @click="openRow(m)">
                  <span class="mail-row__sender mtrl-label-large">{{ m.from }}</span>
                  <span class="mail-row__subject mtrl-body-medium">{{ m.subject }}</span>
                  <span v-if="m.attachments?.length" class="mail-row__attachments mtrl-label-small">{{ attachmentCountText(m.attachments) }}</span>
                  <span class="mail-row__snippet mtrl-body-small">{{ m.snippet }}</span>
                  <span class="mail-row__time mtrl-body-small">{{ m.time }}</span>
                </button>
                <MIconButton class="mail-row__star" toggle :icon="icons.star" :selected-icon="icons.starFill"
                  :selected="m.starred" :aria-label="STAR_LABEL" @change="star(m)" />
              </li>
            </template>
          </ul>
        </div>
        <div class="mail__detail-pane">
          <div v-if="!open" class="mail__placeholder mtrl-body-medium">{{ EMPTY_DETAIL }}</div>
          <article v-else class="mail-message">
            <header class="mail-message__head">
              <MIconButton class="mail-message__back" :icon="icons.back" :aria-label="BACK_LABEL" @click="back" />
              <h2 class="mail-message__subject mtrl-title-large" tabindex="-1">{{ open.subject }}</h2>
            </header>
            <div class="mail-message__sender">
              <MAvatar class="mail-message__avatar" variant="text" size="medium" :text="initialsOf(open.from)" decorative />
              <div class="mail-message__from">
                <p class="mail-message__meta mtrl-title-small">{{ open.from }} · {{ open.address }}</p>
                <p v-if="open.to" class="mail-message__to mtrl-body-small">To {{ open.to }}</p>
                <p v-if="open.cc?.length" class="mail-message__cc mtrl-body-small">Cc {{ open.cc.join(', ') }}</p>
                <p class="mail-message__date mtrl-body-small">{{ open.date }}</p>
              </div>
            </div>
            <div class="mail-message__body mtrl-body-medium"><p v-for="(p, i) in open.body" :key="i">{{ p }}</p></div>
            <ul v-if="open.attachments?.length" class="mail-message__attachments" :aria-label="ATTACHMENTS_LABEL">
              <li v-for="file in open.attachments" :key="file" class="mail-message__attachment mtrl-label-medium">{{ file }}</li>
            </ul>
            <footer class="mail-message__actions">
              <MButton variant="outlined" :icon="icons.reply" @click="reply">Reply</MButton>
              <MButton variant="outlined" :icon="icons.replyAll" @click="replyAll">{{ REPLY_ALL_LABEL }}</MButton>
              <MButton v-if="archiveable(open)" variant="outlined" :icon="icons.archive" @click="archiveOpenMessage">{{ ARCHIVE_LABEL }}</MButton>
              <MButton variant="outlined" :icon="icons.delete" @click="deleteOpenMessage">{{ DELETE_LABEL }}</MButton>
            </footer>
          </article>
        </div>
      </div>
      <MExtendedFab class="mail__compose" :icon="icons.edit" @click="compose">Compose</MExtendedFab>
      <MDialog ref="dialog" class="mail-compose" :headline="COMPOSE_HEADLINE" @close="closeCompose">
        <div class="mail-compose__fields">
          <MTextField v-model="s.draft.to" label="To" variant="outlined" />
          <MTextField v-model="s.draft.subject" label="Subject" variant="outlined" />
          <MTextField v-model="s.draft.message" label="Message" variant="outlined" type="multiline" />
        </div>
        <template #actions>
          <MButton variant="text" @click="cancelCompose">Cancel</MButton>
          <MButton :disabled="sendDisabled" @click="send">Send</MButton>
        </template>
      </MDialog>
      <MSnackbar ref="snackbar" :message="SENT_TEXT" />
    </section>`,
});
