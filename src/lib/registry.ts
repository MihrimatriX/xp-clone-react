import type { ComponentType } from "react";
import RunDialog from "../components/shell/RunDialog";
import type { Win } from "../store/windows";
import Calculator from "../components/apps/Calculator";
import CommandPrompt from "../components/apps/CommandPrompt";
import DisplayProperties from "../components/apps/DisplayProperties";
import Explorer from "../components/apps/Explorer";
import AccessibilityOptions from "../components/apps/AccessibilityOptions";
import AddRemovePrograms from "../components/apps/AddRemovePrograms";
import DateTimeProperties from "../components/apps/DateTimeProperties";
import FileProperties from "../components/apps/FileProperties";
import FolderOptions from "../components/apps/FolderOptions";
import HelpCenter from "../components/apps/HelpCenter";
import SecurityCenter from "../components/apps/SecurityCenter";
import SoundProperties from "../components/apps/SoundProperties";
import SystemProperties from "../components/apps/SystemProperties";
import UserAccounts from "../components/apps/UserAccounts";
import InternetExplorer from "../components/apps/InternetExplorer";
import Minesweeper from "../components/apps/Minesweeper";
import Notepad from "../components/apps/Notepad";
import MailMessage from "../components/apps/MailMessage";
import MediaPlayer from "../components/apps/MediaPlayer";
import MessengerChat from "../components/apps/MessengerChat";
import MessengerMain from "../components/apps/MessengerMain";
import OutlookExpress from "../components/apps/OutlookExpress";
import Paint from "../components/apps/Paint";
import Solitaire from "../components/apps/Solitaire";
import PictureViewer from "../components/apps/PictureViewer";
import TaskManager from "../components/apps/TaskManager";
import WordPad from "../components/apps/WordPad";

export type AppProps = { win: Win };
interface AppDef {
  id: string; // also the command name for Start > Run
  title: string;
  icon: string; // CSS icon class suffix, see .ico-* in styles/global.css
  component: ComponentType<AppProps>;
  defaultSize: { w: number; h: number };
  resizable?: boolean; // defaults to true
  dialog?: boolean; // a dialog or property sheet: no title bar icon, Help and Close only
  internal?: boolean; // opened by the shell, never by name
  place?: (W: number, H: number, w: number, h: number) => [x: number, y: number]; // where it opens, if not cascaded
  singleInstance?: boolean;
  opens?: string[]; // file extensions this app handles
  edits?: string[]; // extensions it offers "Edit" for in the right-click menu
}

const IMAGES = ["png", "jpg", "jpeg", "bmp", "gif"]; // what Paint can edit
const PICTURES = [...IMAGES, "svg"]; // what the viewer and the desktop background can show

/** Property sheets are fixed-size, single-instance dialogs. */
const sheet = (
  id: string,
  title: string,
  icon: string,
  component: AppDef["component"],
  w: number,
  h: number,
): AppDef => ({
  id,
  title,
  icon,
  component,
  defaultSize: { w, h },
  resizable: false,
  dialog: true,
  singleInstance: true,
});

const list: AppDef[] = [
  { id: "explorer", title: "Windows Explorer", icon: "folder", component: Explorer, defaultSize: { w: 740, h: 520 } },
  {
    id: "notepad",
    title: "Notepad",
    icon: "notepad",
    component: Notepad,
    defaultSize: { w: 560, h: 400 },
    opens: ["txt", "ini", "bat", "log"],
  },
  {
    id: "calc",
    title: "Calculator",
    icon: "calc",
    component: Calculator,
    defaultSize: { w: 270, h: 260 },
    resizable: false,
  },
  { id: "cmd", title: "Command Prompt", icon: "cmd", component: CommandPrompt, defaultSize: { w: 670, h: 420 } },
  {
    id: "winmine",
    title: "Minesweeper",
    icon: "mine",
    component: Minesweeper,
    defaultSize: { w: 170, h: 250 },
    resizable: false,
  },
  {
    id: "sol",
    title: "Solitaire",
    icon: "sol",
    component: Solitaire,
    defaultSize: { w: 620, h: 560 },
  },
  {
    id: "wmplayer",
    title: "Windows Media Player",
    icon: "wmplayer",
    component: MediaPlayer,
    defaultSize: { w: 620, h: 460 },
    singleInstance: true,
    opens: ["tune", "mp3", "wav", "ogg"],
  },
  {
    id: "mspaint",
    title: "Paint",
    icon: "paint",
    component: Paint,
    defaultSize: { w: 760, h: 580 },
    edits: IMAGES,
  },
  {
    id: "imgview",
    title: "Windows Picture and Fax Viewer",
    icon: "imgview",
    component: PictureViewer,
    defaultSize: { w: 640, h: 520 },
    opens: PICTURES,
  },
  {
    id: "wordpad",
    title: "WordPad",
    icon: "wordpad",
    component: WordPad,
    defaultSize: { w: 680, h: 500 },
    opens: ["rtf"],
  },
  {
    id: "taskmgr",
    title: "Windows Task Manager",
    icon: "taskmgr",
    component: TaskManager,
    defaultSize: { w: 404, h: 448 },
    singleInstance: true,
  },
  {
    id: "iexplore",
    title: "Internet Explorer",
    icon: "globe",
    component: InternetExplorer,
    defaultSize: { w: 820, h: 600 },
  },
  {
    id: "msimn",
    title: "Outlook Express",
    icon: "oe",
    component: OutlookExpress,
    defaultSize: { w: 800, h: 580 },
    singleInstance: true,
  },
  {
    id: "oemsg",
    title: "New Message",
    icon: "mail",
    component: MailMessage,
    defaultSize: { w: 600, h: 440 },
    internal: true,
  },
  {
    id: "msnmsgr",
    title: "MSN Messenger",
    icon: "messenger",
    component: MessengerMain,
    defaultSize: { w: 288, h: 560 },
    place: (W, H, w, h) => [W - w - 40, Math.max(0, Math.min(40, H - h))], // on the right, out of the way
    singleInstance: true,
  },
  {
    id: "msnchat",
    title: "Conversation",
    icon: "msn-group",
    component: MessengerChat,
    defaultSize: { w: 530, h: 500 },
    internal: true,
  },
  {
    id: "display",
    title: "Display Properties",
    icon: "display",
    component: DisplayProperties,
    defaultSize: { w: 404, h: 454 },
    resizable: false,
    dialog: true,
    singleInstance: true,
  },
  {
    id: "control",
    title: "Control Panel",
    icon: "control",
    component: Explorer,
    defaultSize: { w: 760, h: 520 },
  },
  sheet("sysdm", "System Properties", "computer", SystemProperties, 410, 450),
  sheet("timedate", "Date and Time Properties", "datetime", DateTimeProperties, 420, 350),
  sheet("mmsys", "Sounds and Audio Devices Properties", "sounds", SoundProperties, 404, 440),
  sheet("access", "Accessibility Options", "accessibility", AccessibilityOptions, 404, 330),
  { ...sheet("folderopts", "Folder Options", "folder", FolderOptions, 380, 320), internal: true },
  { ...sheet("fileprops", "Properties", "file", FileProperties, 367, 450), internal: true, singleInstance: false },
  {
    id: "appwiz",
    title: "Add or Remove Programs",
    icon: "addremove",
    component: AddRemovePrograms,
    defaultSize: { w: 650, h: 460 },
    singleInstance: true,
  },
  {
    id: "wscui",
    title: "Windows Security Center",
    icon: "security",
    component: SecurityCenter,
    defaultSize: { w: 640, h: 500 },
    singleInstance: true,
  },
  {
    id: "nusrmgr",
    title: "User Accounts",
    icon: "users",
    component: UserAccounts,
    defaultSize: { w: 640, h: 460 },
    singleInstance: true,
  },
  {
    id: "helpctr",
    title: "Help and Support Center",
    icon: "help",
    component: HelpCenter,
    defaultSize: { w: 780, h: 560 },
    singleInstance: true,
  },
  {
    id: "run",
    title: "Run",
    icon: "run",
    component: RunDialog,
    defaultSize: { w: 347, h: 163 },
    resizable: false,
    dialog: true,
    place: (_W, H, _w, h) => [4, H - h - 4], // just above the Start button
    singleInstance: true,
  },
];

export const apps: Record<string, AppDef> = Object.fromEntries(list.map((a) => [a.id, a]));
export const appForExt = (ext: string) => list.find((a) => ext && a.opens?.includes(ext));
export const appToEdit = (ext: string) => list.find((a) => a.edits?.includes(ext));
export const isImage = (ext: string) => PICTURES.includes(ext);
