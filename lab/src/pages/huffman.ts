/* Huffman lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
import HuffmanApp from "../labs/huffman/HuffmanApp.svelte";

const target = must<HTMLElement>("#huffman-app");
mount(HuffmanApp, { target });
