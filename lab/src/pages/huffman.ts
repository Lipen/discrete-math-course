/* Huffman lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
// Side effect: renders the static [data-tex] placeholders in the page markup.
import "../core/math";
import HuffmanApp from "../labs/huffman/HuffmanApp.svelte";

const target = must<HTMLElement>("#huffman-app");
mount(HuffmanApp, { target });
