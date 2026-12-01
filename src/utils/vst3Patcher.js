import { COLORS } from './ottPlugin.js';
import { buildHex8, parseHex8 } from './colorUtils.js';

const IMAGE_DOS_SIGNATURE = 0x5a4d; // MZ
const IMAGE_NT_SIGNATURE = 0x00004550; // PE\0\0
const IMAGE_NT_OPTIONAL_HDR64_MAGIC = 0x020b;

const DD_RESOURCE = 2;
const DD_SECURITY = 4;

const PNG_RESOURCE_BY_SLOT = {
  background: '128',
  knob: '130',
  knobRing: '131',
};

const SLOT_BY_PNG_ID = {
  128: 'background',
  130: 'knob',
  131: 'knobRing',
};

const ORIGINAL_IDLE_TITLE = 'MULTIBAND UP/DOWN COMPRESSOR';
const REOTT_IDLE_TITLE = 'SKINNED WITH RE-OTT';
const ACCEPTED_IDLE_TITLES = new Set([
  ORIGINAL_IDLE_TITLE,
  'MADE WITH RE-OTT',
  REOTT_IDLE_TITLE,
]);
const IDLE_TITLE_SLOT_LEN = ORIGINAL_IDLE_TITLE.length + 1; // 29 bytes including NUL

// x86-64 opcode signatures verified against OTT.vst3 / OTT_noknob.vst3
const PATTERNS = {
  mainKnob:
    '48 8D 55 C7 0F 57 C0 C7 45 77 ?? ?? ?? ?? 48 8B CF C7 45 67 ?? ?? ?? ?? C7 45 6F ?? ?? ?? ?? 0F 11 45 C7',
  screenKnob:
    '0F 57 C0 C7 84 24 B0 00 00 00 ?? ?? ?? ?? 48 8B CF 0F 11 44 24 30 FF 90 E0 02 00 00',
  titleText:
    'FF 90 C0 02 00 00 C7 44 24 40 ?? ?? ?? ?? 48 8B 8E F0 00 00 00 48 8B 01',
  aboutText:
    '49 8B CE E8 ?? ?? ?? ?? C7 44 24 30 ?? ?? ?? ?? 49 8B 06 48 8D 54 24 30 49 8B CE FF 90 D0 00 00 00',
  aboutBgOrig:
    '8B 05 ?? ?? ?? ?? 89 44 24 30 49 8B 06 48 8D 54 24 30 49 8B CE FF 90 C0 00 00 00',
  aboutBgPatched:
    'C7 44 24 30 ?? ?? ?? ?? 90 90 49 8B 06 48 8D 54 24 30 49 8B CE FF 90 C0 00 00 00',
  aboutShadow:
    '49 8B 06 48 8D 15 ?? ?? ?? ?? 49 8B CE FF 90 D0 00 00 00 C7 44 24 30 00 00 00 00',
  mainValueText:
    'FF 90 D0 02 00 00 8B 05 ?? ?? ?? ?? 89 44 24 40 49 8B 4D 00',
  bandGainText:
    'FF 90 D0 02 00 00 8B 05 ?? ?? ?? ?? 89 44 24 40 49 8B 0F',
  meterBase:
    'F3 0F 5C F0 F2 0F 10 5B 18 48 8D 15 ?? ?? ?? ?? F2 0F 10 4B 28',
  idleTitleRef:
    '48 8B 8B F0 00 00 00 48 8D 15 ?? ?? ?? ?? 48 8B 01 FF 90 50 03 00 00',
};

function alignUp(value, align) {
  if (!align) return value;
  const rem = value % align;
  return rem === 0 ? value : value + (align - rem);
}

function compilePattern(patStr) {
  return patStr.split(' ').map((tok) => (tok === '??' ? -1 : Number.parseInt(tok, 16)));
}

function findPattern(bytes, start, end, patStr) {
  const pat = compilePattern(patStr);
  const limit = Math.min(end, bytes.length) - pat.length;
  for (let i = Math.max(0, start); i <= limit; i += 1) {
    let matched = true;
    for (let k = 0; k < pat.length; k += 1) {
      if (pat[k] !== -1 && bytes[i + k] !== pat[k]) {
        matched = false;
        break;
      }
    }
    if (matched) return i;
  }
  return -1;
}

function parsePE(bytes) {
  if (bytes.length < 0x100) {
    throw new Error('File is too small to be a valid .vst3 PE binary.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint16(0, true) !== IMAGE_DOS_SIGNATURE) {
    throw new Error('Invalid VST3 file: missing Windows MZ header (x64 PE .vst3 required).');
  }
  const eLfanew = view.getUint32(0x3c, true);
  if (eLfanew + 24 > bytes.length || view.getUint32(eLfanew, true) !== IMAGE_NT_SIGNATURE) {
    throw new Error('Invalid VST3 file: missing PE signature.');
  }

  const numberOfSections = view.getUint16(eLfanew + 6, true);
  const sizeOfOptionalHeader = view.getUint16(eLfanew + 20, true);
  const optOff = eLfanew + 24;
  if (view.getUint16(optOff, true) !== IMAGE_NT_OPTIONAL_HDR64_MAGIC) {
    throw new Error('Unsupported VST3 format: expected 64-bit Windows PE32+ (.vst3).');
  }

  const sizeOfInitDataOff = optOff + 8;
  const sectionAlignment = view.getUint32(optOff + 32, true);
  const fileAlignment = view.getUint32(optOff + 36, true);
  const sizeOfImageOff = optOff + 56;
  const sizeOfHeaders = view.getUint32(optOff + 60, true);
  const checksumOff = optOff + 64;
  const numberOfRvaAndSizes = view.getUint32(optOff + 108, true);
  const dataDirectoryOff = optOff + 112;

  const dataDirectories = [];
  for (let i = 0; i < Math.min(16, numberOfRvaAndSizes); i += 1) {
    const off = dataDirectoryOff + i * 8;
    dataDirectories.push({
      off,
      rva: view.getUint32(off, true),
      size: view.getUint32(off + 4, true),
    });
  }

  const secTableOff = optOff + sizeOfOptionalHeader;
  const sections = [];
  for (let i = 0; i < numberOfSections; i += 1) {
    const off = secTableOff + i * 40;
    let name = '';
    for (let j = 0; j < 8; j += 1) {
      const ch = bytes[off + j];
      if (ch === 0) break;
      name += String.fromCharCode(ch);
    }
    sections.push({
      index: i,
      off,
      name,
      virtualSize: view.getUint32(off + 8, true),
      virtualAddress: view.getUint32(off + 12, true),
      sizeOfRawData: view.getUint32(off + 16, true),
      pointerToRawData: view.getUint32(off + 20, true),
      characteristics: view.getUint32(off + 36, true),
    });
  }

  return {
    view,
    eLfanew,
    optOff,
    sizeOfInitDataOff,
    sectionAlignment,
    fileAlignment,
    sizeOfImageOff,
    sizeOfHeaders,
    checksumOff,
    dataDirectories,
    sections,
  };
}

function rvaToSection(pe, rva) {
  for (const sec of pe.sections) {
    const span = Math.max(sec.virtualSize, sec.sizeOfRawData);
    if (rva >= sec.virtualAddress && rva < sec.virtualAddress + span) {
      return sec;
    }
  }
  return null;
}

function rvaToFileOffset(pe, rva) {
  const sec = rvaToSection(pe, rva);
  if (!sec) return -1;
  return rva - sec.virtualAddress + sec.pointerToRawData;
}

function fileOffsetToRva(pe, fileOffset) {
  for (const sec of pe.sections) {
    if (fileOffset >= sec.pointerToRawData && fileOffset < sec.pointerToRawData + sec.sizeOfRawData) {
      return fileOffset - sec.pointerToRawData + sec.virtualAddress;
    }
  }
  return -1;
}

function readRgbaHex(bytes, off) {
  const toHex = (b) => b.toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(bytes[off])}${toHex(bytes[off + 1])}${toHex(bytes[off + 2])}${toHex(bytes[off + 3])}`;
}

function writeRgbaBytes(bytes, off, hexColor) {
  const { r, g, b, a } = parseHex8(hexColor);
  bytes[off] = r;
  bytes[off + 1] = g;
  bytes[off + 2] = b;
  bytes[off + 3] = a;
}

function resolveRipRelFileOffset(bytes, pe, instrFileOff, dispOffset) {
  const disp = pe.view.getInt32(instrFileOff + dispOffset, true);
  const nextRva = fileOffsetToRva(pe, instrFileOff + dispOffset + 4);
  if (nextRva < 0) return -1;
  return rvaToFileOffset(pe, nextRva + disp);
}

function locateColorTargets(bytes, pe) {
  const textSec = pe.sections.find((s) => s.name === '.text');
  if (!textSec) {
    throw new Error('Could not find .text section in uploaded .vst3.');
  }
  const tStart = textSec.pointerToRawData;
  const tEnd = tStart + textSec.sizeOfRawData;

  const mainKnobOff = findPattern(bytes, tStart, tEnd, PATTERNS.mainKnob);
  const screenKnobOff = findPattern(bytes, tStart, tEnd, PATTERNS.screenKnob);
  const titleTextOff = findPattern(bytes, tStart, tEnd, PATTERNS.titleText);
  const aboutTextOff = findPattern(bytes, tStart, tEnd, PATTERNS.aboutText);
  const mainValRef = findPattern(bytes, tStart, tEnd, PATTERNS.mainValueText);
  const bandGainRef = findPattern(bytes, tStart, tEnd, PATTERNS.bandGainText);
  const meterBaseRef = findPattern(bytes, tStart, tEnd, PATTERNS.meterBase);
  const aboutShadowRef = findPattern(bytes, tStart, tEnd, PATTERNS.aboutShadow);
  const idleTitleRef = findPattern(bytes, tStart, tEnd, PATTERNS.idleTitleRef);

  const aboutBgOrigOff = findPattern(bytes, tStart, tEnd, PATTERNS.aboutBgOrig);
  const aboutBgPatchedOff =
    aboutBgOrigOff === -1 ? findPattern(bytes, tStart, tEnd, PATTERNS.aboutBgPatched) : -1;

  if (
    mainKnobOff < 0 ||
    screenKnobOff < 0 ||
    titleTextOff < 0 ||
    aboutTextOff < 0 ||
    mainValRef < 0 ||
    bandGainRef < 0 ||
    meterBaseRef < 0 ||
    aboutShadowRef < 0 ||
    (aboutBgOrigOff < 0 && aboutBgPatchedOff < 0)
  ) {
    throw new Error(
      'Uploaded .vst3 does not match supported Xfer OTT VST3 (Windows x64 v1.37) code signatures.'
    );
  }

  const mainValueOff = resolveRipRelFileOffset(bytes, pe, mainValRef, 8);
  const bandGainOff = resolveRipRelFileOffset(bytes, pe, bandGainRef, 8);
  const meterBaseOff = resolveRipRelFileOffset(bytes, pe, meterBaseRef, 12);
  const aboutShadowOff = resolveRipRelFileOffset(bytes, pe, aboutShadowRef, 6);
  let idleTitleStrOff = idleTitleRef >= 0 ? resolveRipRelFileOffset(bytes, pe, idleTitleRef, 10) : -1;

  if (idleTitleStrOff >= 0 && idleTitleStrOff + IDLE_TITLE_SLOT_LEN <= bytes.length) {
    let existing = '';
    for (let i = 0; i < IDLE_TITLE_SLOT_LEN; i += 1) {
      const ch = bytes[idleTitleStrOff + i];
      if (ch === 0) break;
      existing += String.fromCharCode(ch);
    }
    if (!ACCEPTED_IDLE_TITLES.has(existing)) {
      idleTitleStrOff = -1;
    }
  } else {
    idleTitleStrOff = -1;
  }

  if (mainValueOff < 0 || bandGainOff < 0 || meterBaseOff < 0 || aboutShadowOff < 0) {
    throw new Error('Failed to resolve OTT .data color addresses in uploaded .vst3.');
  }

  return {
    directOffsets: {
      knobPointer: mainKnobOff + 10,
      knobShadowFar: mainKnobOff + 20,
      knobShadowNear: mainKnobOff + 27,
      screenKnob: screenKnobOff + 10,
      titleText: titleTextOff + 10,
      resizeOverlayText: aboutTextOff + 12,
      mainValueText: mainValueOff,
      bandGainText: bandGainOff,
      meterInactive: meterBaseOff,
      meterUpward: meterBaseOff + 4,
      meterBypassed: meterBaseOff + 8,
      meterDownward: meterBaseOff + 12,
      meterInBar: meterBaseOff + 16,
      meterOutBar: meterBaseOff + 20,
    },
    aboutBg:
      aboutBgOrigOff >= 0
        ? { patched: false, codeOff: aboutBgOrigOff, colorOff: resolveRipRelFileOffset(bytes, pe, aboutBgOrigOff, 2) }
        : { patched: true, codeOff: aboutBgPatchedOff, colorOff: aboutBgPatchedOff + 4 },
    aboutShadowOff,
    idleTitleStrOff,
  };
}

function walkResourceTree(bytes, pe) {
  const ddRsrc = pe.dataDirectories[DD_RESOURCE];
  if (!ddRsrc || !ddRsrc.rva) {
    throw new Error('Uploaded .vst3 does not contain a PE .rsrc resource section.');
  }
  const rsrcSec = rvaToSection(pe, ddRsrc.rva);
  if (!rsrcSec) {
    throw new Error('Could not map PE .rsrc directory.');
  }

  const baseRaw = rsrcSec.pointerToRawData;
  const view = pe.view;
  let maxMetaEnd = 0;
  const leaves = [];

  function readResString(strOff) {
    const absOff = baseRaw + strOff;
    const len = view.getUint16(absOff, true);
    maxMetaEnd = Math.max(maxMetaEnd, strOff + 2 + len * 2);
    let out = '';
    for (let i = 0; i < len; i += 1) {
      out += String.fromCharCode(view.getUint16(absOff + 2 + i * 2, true));
    }
    return out;
  }

  function walkDir(dirOff, path) {
    maxMetaEnd = Math.max(maxMetaEnd, dirOff + 16);
    const numNamed = view.getUint16(baseRaw + dirOff + 12, true);
    const numId = view.getUint16(baseRaw + dirOff + 14, true);
    const total = numNamed + numId;

    for (let i = 0; i < total; i += 1) {
      const entryOff = dirOff + 16 + i * 8;
      maxMetaEnd = Math.max(maxMetaEnd, entryOff + 8);
      const nameOrId = view.getUint32(baseRaw + entryOff, true);
      const childOff = view.getUint32(baseRaw + entryOff + 4, true);

      const label =
        nameOrId & 0x80000000
          ? readResString(nameOrId & 0x7fffffff)
          : String(nameOrId);

      const nextPath = [...path, label];
      if (childOff & 0x80000000) {
        walkDir(childOff & 0x7fffffff, nextPath);
      } else {
        const dataEntryLocalOff = childOff;
        maxMetaEnd = Math.max(maxMetaEnd, dataEntryLocalOff + 16);
        const absDataEntry = baseRaw + dataEntryLocalOff;
        leaves.push({
          typeName: nextPath[0] ?? '',
          nameId: nextPath[1] ?? '',
          langId: nextPath[2] ?? '',
          dataEntryLocalOff,
          oldRva: view.getUint32(absDataEntry, true),
          oldSize: view.getUint32(absDataEntry + 4, true),
        });
      }
    }
  }

  walkDir(0, []);
  return { rsrcSec, maxMetaEnd, leaves };
}

function computePeChecksum(bytes, checksumOff) {
  let sum = 0;
  const evenLen = bytes.length - (bytes.length % 2);
  for (let i = 0; i < evenLen; i += 2) {
    if (i === checksumOff || i === checksumOff + 2) continue;
    sum += bytes[i] | (bytes[i + 1] << 8);
    sum = (sum & 0xffff) + (sum >>> 16);
  }
  if (bytes.length % 2 === 1) {
    sum += bytes[bytes.length - 1];
    sum = (sum & 0xffff) + (sum >>> 16);
  }
  sum = (sum & 0xffff) + (sum >>> 16);
  return (sum + bytes.length) >>> 0;
}

/**
 * Validates and inspects an uploaded OTT.vst3 buffer, returning extracted colors
 * and PNG sprite blobs (128: background, 130: knob, 131: knob-ring).
 */
export function inspectVst3Binary(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const pe = parsePE(bytes);
  const targets = locateColorTargets(bytes, pe);
  const { leaves } = walkResourceTree(bytes, pe);

  const colors = {};
  for (const [key, off] of Object.entries(targets.directOffsets)) {
    colors[key] = buildHex8(readRgbaHex(bytes, off).slice(0, 7), bytes[off + 3]);
  }
  colors.resizeOverlayBg = readRgbaHex(bytes, targets.aboutBg.colorOff);
  colors.resizeOverlayShadow = readRgbaHex(bytes, targets.aboutShadowOff);

  const pngBytesBySlot = {};
  for (const leaf of leaves) {
    if (leaf.typeName !== 'PNG') continue;
    const slotKey = SLOT_BY_PNG_ID[leaf.nameId];
    if (!slotKey) continue;
    const fileOff = rvaToFileOffset(pe, leaf.oldRva);
    if (fileOff < 0 || fileOff + leaf.oldSize > bytes.length) {
      throw new Error(`Invalid resource bounds for PNG/${leaf.nameId}.`);
    }
    pngBytesBySlot[slotKey] = bytes.slice(fileOff, fileOff + leaf.oldSize);
  }

  for (const slotKey of Object.keys(PNG_RESOURCE_BY_SLOT)) {
    if (!pngBytesBySlot[slotKey]) {
      throw new Error(
        `Missing PNG/${PNG_RESOURCE_BY_SLOT[slotKey]} resource inside uploaded .vst3.`
      );
    }
  }

  return {
    fileSize: bytes.length,
    colors,
    pngBytesBySlot,
  };
}

function buildUpdatedRsrcSection(bytes, pe, rsrcInfo, replacementsById) {
  const { rsrcSec, maxMetaEnd, leaves } = rsrcInfo;
  const sorted = [...leaves].sort((a, b) => a.oldRva - b.oldRva);

  const payloads = sorted.map((leaf) => {
    const replacement =
      leaf.typeName === 'PNG' ? replacementsById[leaf.nameId] : undefined;
    if (replacement) return replacement;
    const fileOff = rvaToFileOffset(pe, leaf.oldRva);
    return bytes.slice(fileOff, fileOff + leaf.oldSize);
  });

  let cursor = alignUp(maxMetaEnd, 4);
  const leafPlacements = [];
  for (let i = 0; i < sorted.length; i += 1) {
    cursor = alignUp(cursor, 4);
    leafPlacements.push({
      leaf: sorted[i],
      localOff: cursor,
      payload: payloads[i],
    });
    cursor += payloads[i].length;
  }

  const newRsrcVSize = cursor;
  const newRsrcRawSize = alignUp(newRsrcVSize, pe.fileAlignment);
  const newRsrcBytes = new Uint8Array(newRsrcRawSize);

  // Preserve directory tables, strings, and data entry structures at the head of .rsrc
  newRsrcBytes.set(
    bytes.subarray(rsrcSec.pointerToRawData, rsrcSec.pointerToRawData + maxMetaEnd),
    0
  );

  const rsrcView = new DataView(newRsrcBytes.buffer);
  for (const item of leafPlacements) {
    newRsrcBytes.set(item.payload, item.localOff);
    rsrcView.setUint32(
      item.leaf.dataEntryLocalOff,
      rsrcSec.virtualAddress + item.localOff,
      true
    );
    rsrcView.setUint32(item.leaf.dataEntryLocalOff + 4, item.payload.length, true);
  }

  return { newRsrcBytes, newRsrcVSize, newRsrcRawSize };
}

function rebuildPeWithNewRsrc(bytes, pe, rsrcInfo, newRsrcBytes, newRsrcVSize, newRsrcRawSize) {
  const rsrcSec = rsrcInfo.rsrcSec;
  const relocDd = pe.dataDirectories[5];
  if (relocDd && relocDd.rva) {
    const relocOff = rvaToFileOffset(pe, relocDd.rva);
    if (relocOff >= 0) {
      let pos = relocOff;
      const relocEnd = relocOff + relocDd.size;
      while (pos + 8 <= relocEnd) {
        const pageRva = pe.view.getUint32(pos, true);
        const blockSize = pe.view.getUint32(pos + 4, true);
        if (blockSize === 0) break;
        if (pageRva >= rsrcSec.virtualAddress) {
          throw new Error('Cannot resize .rsrc: base relocations reference addresses inside .rsrc.');
        }
        pos += blockSize;
      }
    }
  }

  const updatedSections = pe.sections.map((s) => ({ ...s }));
  const rsrcIdx = rsrcSec.index;
  const oldRsrcRawSize = rsrcSec.sizeOfRawData;

  updatedSections[rsrcIdx].virtualSize = newRsrcVSize;
  updatedSections[rsrcIdx].sizeOfRawData = newRsrcRawSize;

  let nextVA = alignUp(
    updatedSections[rsrcIdx].virtualAddress + updatedSections[rsrcIdx].virtualSize,
    pe.sectionAlignment
  );
  let nextRaw = updatedSections[rsrcIdx].pointerToRawData + updatedSections[rsrcIdx].sizeOfRawData;

  const rvaShifts = [];
  for (let i = rsrcIdx + 1; i < updatedSections.length; i += 1) {
    const oldSec = pe.sections[i];
    rvaShifts.push({
      oldStart: oldSec.virtualAddress,
      oldEnd: oldSec.virtualAddress + Math.max(oldSec.virtualSize, oldSec.sizeOfRawData),
      delta: nextVA - oldSec.virtualAddress,
    });
    updatedSections[i].virtualAddress = nextVA;
    updatedSections[i].pointerToRawData = nextRaw;
    nextVA = alignUp(nextVA + updatedSections[i].virtualSize, pe.sectionAlignment);
    nextRaw += updatedSections[i].sizeOfRawData;
  }

  const lastSec = updatedSections[updatedSections.length - 1];
  const totalFileSize = Math.max(
    pe.sizeOfHeaders,
    ...updatedSections.map((s) => s.pointerToRawData + s.sizeOfRawData)
  );
  const out = new Uint8Array(totalFileSize);
  const outView = new DataView(out.buffer);

  // Copy headers before sections
  out.set(bytes.subarray(0, pe.sizeOfHeaders), 0);

  // Copy all section raw contents (using newRsrcBytes for .rsrc)
  for (let i = 0; i < updatedSections.length; i += 1) {
    const oldSec = pe.sections[i];
    const newSec = updatedSections[i];
    if (i === rsrcIdx) {
      out.set(newRsrcBytes, newSec.pointerToRawData);
    } else if (oldSec.sizeOfRawData > 0) {
      out.set(
        bytes.subarray(oldSec.pointerToRawData, oldSec.pointerToRawData + oldSec.sizeOfRawData),
        newSec.pointerToRawData
      );
    }

    // Update section header fields
    outView.setUint32(newSec.off + 8, newSec.virtualSize, true);
    outView.setUint32(newSec.off + 12, newSec.virtualAddress, true);
    outView.setUint32(newSec.off + 16, newSec.sizeOfRawData, true);
    outView.setUint32(newSec.off + 20, newSec.pointerToRawData, true);
  }

  // Update DataDirectories (Resource size, shifted section directories, clear Authenticode cert)
  outView.setUint32(pe.dataDirectories[DD_RESOURCE].off + 4, newRsrcVSize, true);
  for (let d = 0; d < pe.dataDirectories.length; d += 1) {
    const dd = pe.dataDirectories[d];
    if (d === DD_SECURITY) {
      outView.setUint32(dd.off, 0, true);
      outView.setUint32(dd.off + 4, 0, true);
      continue;
    }
    if (!dd.rva) continue;
    for (const shift of rvaShifts) {
      if (dd.rva >= shift.oldStart && dd.rva < shift.oldEnd) {
        outView.setUint32(dd.off, dd.rva + shift.delta, true);
        break;
      }
    }
  }

  // Update OptionalHeader SizeOfInitializedData and SizeOfImage
  const oldInitData = pe.view.getUint32(pe.sizeOfInitDataOff, true);
  outView.setUint32(
    pe.sizeOfInitDataOff,
    (oldInitData + (newRsrcRawSize - oldRsrcRawSize)) >>> 0,
    true
  );
  const newSizeOfImage = alignUp(
    lastSec.virtualAddress + lastSec.virtualSize,
    pe.sectionAlignment
  );
  outView.setUint32(pe.sizeOfImageOff, newSizeOfImage, true);

  // Recompute PE CheckSum
  const checksum = computePeChecksum(out, pe.checksumOff);
  outView.setUint32(pe.checksumOff, checksum, true);
  return out;
}

/**
 * Compiles color edits and PNG asset replacements into a copy of the uploaded
 * OTT.vst3 binary and returns the patched Uint8Array ready for download.
 */
export function compileVst3Binary(
  originalBuffer,
  colors,
  pngReplacements = {},
  { useReottTitle = true } = {}
) {
  const work = new Uint8Array(originalBuffer.byteLength);
  work.set(new Uint8Array(originalBuffer));

  const pe = parsePE(work);
  const targets = locateColorTargets(work, pe);

  for (const [key, off] of Object.entries(targets.directOffsets)) {
    if (colors[key]) {
      writeRgbaBytes(work, off, colors[key]);
    }
  }

  // Replace AboutView fill via inline mov dword [rsp+0x30], imm32 when edited (avoids mutating global kGreyCColor)
  const targetAboutBg = colors.resizeOverlayBg ?? COLORS.resizeOverlayBg;
  const aboutBgChanged =
    targets.aboutBg.patched ||
    parseHex8(targetAboutBg).hex8 !== parseHex8(COLORS.resizeOverlayBg).hex8;
  if (aboutBgChanged) {
    const cOff = targets.aboutBg.codeOff;
    work[cOff] = 0xc7;
    work[cOff + 1] = 0x44;
    work[cOff + 2] = 0x24;
    work[cOff + 3] = 0x30;
    writeRgbaBytes(work, cOff + 4, targetAboutBg);
    work[cOff + 8] = 0x90;
    work[cOff + 9] = 0x90;
  }

  const targetAboutShadow = colors.resizeOverlayShadow ?? COLORS.resizeOverlayShadow;
  if (parseHex8(targetAboutShadow).hex8 !== parseHex8(readRgbaHex(work, targets.aboutShadowOff)).hex8) {
    writeRgbaBytes(work, targets.aboutShadowOff, targetAboutShadow);
  }

  // Stamp idle title block inside .rdata ("SKINNED WITH RE-OTT" or original "MULTIBAND UP/DOWN COMPRESSOR")
  if (targets.idleTitleStrOff >= 0) {
    const titleStr = useReottTitle ? REOTT_IDLE_TITLE : ORIGINAL_IDLE_TITLE;
    work.fill(0, targets.idleTitleStrOff, targets.idleTitleStrOff + IDLE_TITLE_SLOT_LEN);
    for (let i = 0; i < titleStr.length; i += 1) {
      work[targets.idleTitleStrOff + i] = titleStr.charCodeAt(i);
    }
  }

  const replacementsById = {};
  for (const [slotKey, pngBytes] of Object.entries(pngReplacements)) {
    const resId = PNG_RESOURCE_BY_SLOT[slotKey];
    if (resId && pngBytes instanceof Uint8Array && pngBytes.length > 0) {
      replacementsById[resId] = pngBytes;
    }
  }

  if (Object.keys(replacementsById).length > 0) {
    const rsrcInfo = walkResourceTree(work, pe);
    const { newRsrcBytes, newRsrcVSize, newRsrcRawSize } = buildUpdatedRsrcSection(
      work,
      pe,
      rsrcInfo,
      replacementsById
    );
    return rebuildPeWithNewRsrc(work, pe, rsrcInfo, newRsrcBytes, newRsrcVSize, newRsrcRawSize);
  }

  // Clear stale Authenticode cert directory if present and recompute checksum
  const secDd = pe.dataDirectories[DD_SECURITY];
  let out = work;
  if (secDd && secDd.rva > pe.sizeOfHeaders && secDd.rva <= work.length && secDd.size > 0) {
    const view = new DataView(work.buffer);
    view.setUint32(secDd.off, 0, true);
    view.setUint32(secDd.off + 4, 0, true);
    out = work.subarray(0, secDd.rva);
  }

  const outView = new DataView(out.buffer, out.byteOffset, out.byteLength);
  outView.setUint32(pe.checksumOff, computePeChecksum(out, pe.checksumOff), true);
  return out;
}
