/* Groups lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
import "../core/math";
import GroupsApp from "../labs/groups/GroupsApp.svelte";

const target = must<HTMLElement>("#groups-app");
mount(GroupsApp, { target });
