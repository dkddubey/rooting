import React, { useState, useRef, useLayoutEffect, useCallback, useEffect, useContext } from 'react';
import { Member } from '../types/index.js';
import { Lock, Users, ChevronDown, TreePine, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';

interface DragContextValue {
  getOffset: (id: string) => { dx: number; dy: number };
  getSize: (id: string) => { w?: number; h?: number };
  onPointerDownNode: (id: string, e: React.PointerEvent<HTMLButtonElement>) => void;
  onPointerDownResize: (
    id: string,
    edge: 'right' | 'bottom' | 'corner',
    e: React.PointerEvent<HTMLDivElement>
  ) => void;
  consumeSuppressClick: () => boolean;
}

const TreeDragContext = React.createContext<DragContextValue | null>(null);

interface PedigreeTreeProps {
  members: Member[];
  selectedNode: Member;
  onSelect: (member: Member) => void;
  onEdit?: (member: Member) => void;
  highlightedMemberId?: string | null;
  showFullTree?: boolean;
}

export const PedigreeTree: React.FC<PedigreeTreeProps> = ({
  members,
  selectedNode,
  onSelect,
  onEdit,
  highlightedMemberId,
  showFullTree = false
}) => {
  const [upLevels, setUpLevels] = useState<number>(showFullTree ? 10 : 2);
  const [downLevels, setDownLevels] = useState<number>(showFullTree ? 10 : 2);
  const [showExtended, setShowExtended] = useState<boolean>(showFullTree);
  const [zoom, setZoom] = useState<number>(1);
  const zoomRef = useRef<number>(1);
  zoomRef.current = zoom;

  useEffect(() => {
    setUpLevels(showFullTree ? 10 : 2);
    setDownLevels(showFullTree ? 10 : 2);
    setShowExtended(showFullTree);
  }, [showFullTree]);
  const [nodeOffsets, setNodeOffsets] = useState<Record<string, { dx: number; dy: number }>>({});
  const [nodeSizes, setNodeSizes] = useState<Record<string, { w: number; h: number }>>({});

  const canvasRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const dragStateRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origDx: number;
    origDy: number;
    moved: boolean;
  } | null>(null);
  const resizeStateRef = useRef<{
    id: string;
    edge: 'right' | 'bottom' | 'corner';
    startX: number;
    startY: number;
    origW: number;
    origH: number;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const [svgOverlay, setSvgOverlay] = useState<{
    width: number;
    height: number;
    paths: string[];
    dashedLines: Array<{ x1: number; y1: number; x2: number; y2: number; color: string }>;
  }>({ width: 0, height: 0, paths: [], dashedLines: [] });

  useEffect(() => {
    setNodeOffsets({});
    setNodeSizes({});
  }, [selectedNode.id]);

  const registerRef = useCallback((id: string, el: HTMLButtonElement | null) => {
    if (el) nodeRefs.current.set(id, el);
    else nodeRefs.current.delete(id);
  }, []);

  const memberMap = new Map(members.map(m => [m.id, m]));
  const getChildrenOf = (id: string) =>
    members.filter(m => m.fatherId === id || m.motherId === id);

  const getSiblingsOf = (p: Member) => {
    if (!p.fatherId && !p.motherId) return [];
    return members.filter(
      m =>
        m.id !== p.id &&
        ((p.fatherId && m.fatherId === p.fatherId) ||
          (p.motherId && m.motherId === p.motherId))
    );
  };

  const father = selectedNode.fatherId ? memberMap.get(selectedNode.fatherId) : undefined;
  const mother = selectedNode.motherId ? memberMap.get(selectedNode.motherId) : undefined;
  const spouse = selectedNode.spouseId ? memberMap.get(selectedNode.spouseId) : undefined;
  const children = getChildrenOf(selectedNode.id);
  const siblings = getSiblingsOf(selectedNode);
  const unclesAuntsCount =
    (father ? getSiblingsOf(father).length : 0) +
    (mother ? getSiblingsOf(mother).length : 0);

  const hasAnyRelations = Boolean(
    father ||
      mother ||
      spouse ||
      children.length > 0 ||
      (showExtended && (siblings.length > 0 || unclesAuntsCount > 0))
  );

  const recomputeConnectors = useCallback(() => {
    const container = canvasRef.current;
    if (!container) return;
    const cRect = container.getBoundingClientRect();
    if (cRect.width === 0 || cRect.height === 0) return;
    const scale = zoom || 1;

    type Box = { left: number; right: number; top: number; bottom: number; cx: number; cy: number };
    const rects = new Map<string, Box>();

    nodeRefs.current.forEach((el, id) => {
      if (!container.contains(el)) return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;
      const left = (r.left - cRect.left) / scale;
      const right = (r.right - cRect.left) / scale;
      const top = (r.top - cRect.top) / scale;
      const bottom = (r.bottom - cRect.top) / scale;
      rects.set(id, {
        left,
        right,
        top,
        bottom,
        cx: (left + right) / 2,
        cy: (top + bottom) / 2
      });
    });

    const paths: string[] = [];
    const dashedLines: Array<{ x1: number; y1: number; x2: number; y2: number; color: string }> = [];

    // Group rendered children by their rendered parent pair
    const parentGroups = new Map<
      string,
      { f?: Box; m?: Box; children: Box[] }
    >();

    rects.forEach((childBox, childId) => {
      const mObj = memberMap.get(childId);
      if (!mObj) return;
      const fBox = mObj.fatherId ? rects.get(mObj.fatherId) : undefined;
      const mBox = mObj.motherId ? rects.get(mObj.motherId) : undefined;
      if (!fBox && !mBox) return;

      const key = `${fBox ? mObj.fatherId : ''}|${mBox ? mObj.motherId : ''}`;
      let group = parentGroups.get(key);
      if (!group) {
        group = { f: fBox, m: mBox, children: [] };
        parentGroups.set(key, group);
      }
      group.children.push(childBox);
    });

    parentGroups.forEach(({ f, m, children: childBoxes }) => {
      const maxParentBottom = Math.max(f ? f.bottom : 0, m ? m.bottom : 0);
      const minChildTop = Math.min(...childBoxes.map(c => c.top));
      const parentJoinY = maxParentBottom + Math.min(12, Math.max(6, (minChildTop - maxParentBottom) * 0.35));
      const busY = (parentJoinY + minChildTop) / 2;

      if (f) paths.push(`M ${f.cx} ${f.bottom} V ${parentJoinY}`);
      if (m) paths.push(`M ${m.cx} ${m.bottom} V ${parentJoinY}`);
      if (f && m) paths.push(`M ${f.cx} ${parentJoinY} H ${m.cx}`);

      const originX = f && m ? (f.cx + m.cx) / 2 : f ? f.cx : m!.cx;
      paths.push(`M ${originX} ${parentJoinY} V ${busY}`);

      childBoxes.forEach(cBox => {
        paths.push(`M ${originX} ${busY} H ${cBox.cx} V ${cBox.top}`);
      });
    });

    // Spouse dashed line
    if (spouse && rects.has(selectedNode.id) && rects.has(spouse.id)) {
      const sBox = rects.get(selectedNode.id)!;
      const spBox = rects.get(spouse.id)!;
      const x1 = sBox.cx < spBox.cx ? sBox.right : spBox.right;
      const x2 = sBox.cx < spBox.cx ? spBox.left : sBox.left;
      dashedLines.push({ x1, y1: sBox.cy, x2, y2: spBox.cy, color: '#fda4af' });
    }

    // Fallback sibling dashed lines when parents are not rendered
    if (showExtended) {
      const connectUnparentedSiblings = (anchor: Member | undefined, sibs: Member[]) => {
        if (!anchor || !rects.has(anchor.id) || sibs.length === 0) return;
        const anchorHasRenderedParent =
          (anchor.fatherId && rects.has(anchor.fatherId)) ||
          (anchor.motherId && rects.has(anchor.motherId));
        if (anchorHasRenderedParent) return;

        const row = [anchor, ...sibs].filter(x => rects.has(x.id));
        row.sort((a, b) => rects.get(a.id)!.cx - rects.get(b.id)!.cx);
        for (let i = 0; i < row.length - 1; i++) {
          const leftBox = rects.get(row[i].id)!;
          const rightBox = rects.get(row[i + 1].id)!;
          dashedLines.push({
            x1: leftBox.right,
            y1: leftBox.cy,
            x2: rightBox.left,
            y2: rightBox.cy,
            color: '#cbd5e1'
          });
        }
      };
      connectUnparentedSiblings(father, father ? getSiblingsOf(father) : []);
      connectUnparentedSiblings(mother, mother ? getSiblingsOf(mother) : []);
      connectUnparentedSiblings(selectedNode, siblings);
    }

    setSvgOverlay({
      width: cRect.width / scale,
      height: cRect.height / scale,
      paths,
      dashedLines
    });
  }, [members, selectedNode.id, upLevels, downLevels, showExtended, spouse?.id, zoom]);

  useLayoutEffect(() => {
    recomputeConnectors();
    const container = canvasRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(() => recomputeConnectors());
    obs.observe(container);
    return () => obs.disconnect();
  }, [recomputeConnectors, nodeOffsets, nodeSizes]);

  const onPointerDownNode = useCallback(
    (id: string, e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const orig = nodeOffsets[id] || { dx: 0, dy: 0 };
      dragStateRef.current = {
        id,
        startX: e.clientX,
        startY: e.clientY,
        origDx: orig.dx,
        origDy: orig.dy,
        moved: false
      };
    },
    [nodeOffsets]
  );

  const onPointerDownResize = useCallback(
    (id: string, edge: 'right' | 'bottom' | 'corner', e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.stopPropagation();
      e.preventDefault();
      const el = nodeRefs.current.get(id);
      const rect = el?.getBoundingClientRect();
      const currentSize = nodeSizes[id];
      const scale = zoomRef.current || 1;
      resizeStateRef.current = {
        id,
        edge,
        startX: e.clientX,
        startY: e.clientY,
        origW: currentSize?.w ?? (rect ? Math.round(rect.width / scale) : 170),
        origH: currentSize?.h ?? (rect ? Math.round(rect.height / scale) : 60)
      };
    },
    [nodeSizes]
  );

  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      const scale = zoomRef.current || 1;
      const rs = resizeStateRef.current;
      if (rs) {
        const deltaX = (e.clientX - rs.startX) / scale;
        const deltaY = (e.clientY - rs.startY) / scale;
        const nextW =
          rs.edge === 'right' || rs.edge === 'corner'
            ? Math.max(115, Math.min(340, Math.round(rs.origW + deltaX)))
            : rs.origW;
        const nextH =
          rs.edge === 'bottom' || rs.edge === 'corner'
            ? Math.max(48, Math.min(200, Math.round(rs.origH + deltaY)))
            : rs.origH;
        setNodeSizes(prev => ({
          ...prev,
          [rs.id]: { w: nextW, h: nextH }
        }));
        return;
      }

      const ds = dragStateRef.current;
      if (!ds) return;
      const deltaX = (e.clientX - ds.startX) / scale;
      const deltaY = (e.clientY - ds.startY) / scale;
      if (!ds.moved && Math.hypot(deltaX, deltaY) < 4) return;
      ds.moved = true;
      setNodeOffsets(prev => ({
        ...prev,
        [ds.id]: { dx: ds.origDx + deltaX, dy: ds.origDy + deltaY }
      }));
    };
    const handleUp = () => {
      if (resizeStateRef.current) {
        resizeStateRef.current = null;
        suppressClickRef.current = true;
        setTimeout(() => {
          suppressClickRef.current = false;
        }, 50);
      }
      const ds = dragStateRef.current;
      if (!ds) return;
      if (ds.moved) {
        suppressClickRef.current = true;
        setTimeout(() => {
          suppressClickRef.current = false;
        }, 50);
      }
      dragStateRef.current = null;
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, []);

  const dragCtxValue: DragContextValue = {
    getOffset: (id: string) => nodeOffsets[id] || { dx: 0, dy: 0 },
    getSize: (id: string) => nodeSizes[id] || {},
    onPointerDownNode,
    onPointerDownResize,
    consumeSuppressClick: () => {
      if (suppressClickRef.current) {
        suppressClickRef.current = false;
        return true;
      }
      return false;
    }
  };

  const hasOffsets = Object.keys(nodeOffsets).length > 0 || Object.keys(nodeSizes).length > 0;

  // Check if there are additional upper or lower generations beyond current upLevels/downLevels
  const hasMoreUp = (() => {
    const visited = new Set<string>([selectedNode.id]);
    let frontier: Member[] = [selectedNode];
    for (let lvl = 0; lvl < upLevels; lvl++) {
      const next: Member[] = [];
      for (const p of frontier) {
        if (p.fatherId && !visited.has(p.fatherId) && memberMap.has(p.fatherId)) {
          visited.add(p.fatherId);
          next.push(memberMap.get(p.fatherId)!);
        }
        if (p.motherId && !visited.has(p.motherId) && memberMap.has(p.motherId)) {
          visited.add(p.motherId);
          next.push(memberMap.get(p.motherId)!);
        }
      }
      frontier = next;
    }
    return frontier.some(
      p =>
        (p.fatherId && !visited.has(p.fatherId) && memberMap.has(p.fatherId)) ||
        (p.motherId && !visited.has(p.motherId) && memberMap.has(p.motherId))
    );
  })();

  const hasMoreDown = (() => {
    const visited = new Set<string>([selectedNode.id]);
    let frontier: Member[] = [selectedNode];
    for (let lvl = 0; lvl < downLevels; lvl++) {
      const next: Member[] = [];
      for (const p of frontier) {
        for (const c of getChildrenOf(p.id)) {
          if (!visited.has(c.id)) {
            visited.add(c.id);
            next.push(c);
          }
        }
      }
      frontier = next;
    }
    return frontier.some(p => getChildrenOf(p.id).some(c => !visited.has(c.id)));
  })();

  if (!hasAnyRelations) {
    return (
      <div className="text-center py-8 text-xs text-gray-500">
        No parents, spouse, or children linked to {selectedNode.firstName} yet.{' '}
        {onEdit && (
          <button
            onClick={() => onEdit(selectedNode)}
            className="text-blue-600 hover:underline font-medium"
          >
            Link family members
          </button>
        )}
      </div>
    );
  }

  return (
    <TreeDragContext.Provider value={dragCtxValue}>
    <div className="flex flex-col flex-1 min-h-0 space-y-1.5">
      <div className="shrink-0 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowExtended(v => !v)}
            className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
              showExtended
                ? 'bg-blue-50 text-blue-700 border-blue-200'
                : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
            }`}
          >
            <Users className="w-3 h-3" />
            <span>{showExtended ? 'Showing Siblings & Uncles/Aunts' : 'Show Siblings & Uncles/Aunts'}</span>
          </button>

          {hasOffsets && (
            <button
              type="button"
              onClick={() => {
                setNodeOffsets({});
                setNodeSizes({});
              }}
              className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100 transition"
              title="Reset dragged and resized boxes"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Layout</span>
            </button>
          )}
          <div className="inline-flex items-center rounded-full border border-gray-200 bg-gray-50 px-1 py-0.5 text-[11px] font-semibold text-gray-600">
            <button
              type="button"
              onClick={() => setZoom(z => Math.max(0.5, +(z - 0.1).toFixed(2)))}
              className="p-1 rounded-full hover:bg-white hover:text-gray-900 transition"
              title="Zoom out"
              aria-label="Zoom out"
            >
              <ZoomOut className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="px-1.5 text-[11px] font-mono hover:text-blue-600 transition"
              title="Reset zoom"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom(z => Math.min(1.6, +(z + 0.1).toFixed(2)))}
              className="p-1 rounded-full hover:bg-white hover:text-gray-900 transition"
              title="Zoom in"
              aria-label="Zoom in"
            >
              <ZoomIn className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Top "<" (Up) button to load an extra upper generation */}
        {hasMoreUp && (
          <button
            type="button"
            onClick={() => setUpLevels(v => v + 1)}
            className="inline-flex items-center justify-center w-9 h-7 rounded-full bg-gray-100 hover:bg-blue-50 text-gray-600 hover:text-blue-600 border border-gray-200 transition text-sm font-bold"
            title="Show more upper levels"
            aria-label="Show more upper levels"
          >
            <span className="-rotate-90 inline-block leading-none">&gt;</span>
          </button>
        )}
      </div>

      {/* Mobile Vertical Tree (fits screen width, scrolls independently) */}
      <div className="md:hidden flex-1 min-h-0 overflow-auto">
        <div style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}>
          <MobileVerticalTree
            selectedNode={selectedNode}
            spouse={spouse}
            upLevels={upLevels}
            downLevels={downLevels}
            memberMap={memberMap}
            getChildrenOf={getChildrenOf}
            getSiblingsOf={getSiblingsOf}
            showExtended={showExtended}
            highlightedMemberId={highlightedMemberId}
            onSelect={onSelect}
          />
        </div>
      </div>

      {/* Desktop Horizontal Pedigree Canvas */}
      <div className="hidden md:block overflow-auto py-3">
        <div
          ref={canvasRef}
          style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
          className="relative min-w-max mx-auto flex flex-col items-center px-4"
        >
          {svgOverlay.width > 0 && svgOverlay.height > 0 && (
            <svg
              width={svgOverlay.width}
              height={svgOverlay.height}
              className="pointer-events-none absolute inset-0 z-0"
            >
              {svgOverlay.paths.map((d, i) => (
                <path
                  key={`p-${i}`}
                  d={d}
                  fill="none"
                  stroke="#cbd5e1"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
              {svgOverlay.dashedLines.map((l, i) => (
                <line
                  key={`d-${i}`}
                  x1={l.x1}
                  y1={l.y1}
                  x2={l.x2}
                  y2={l.y2}
                  stroke={l.color}
                  strokeWidth={2}
                  strokeDasharray="4 4"
                />
              ))}
            </svg>
          )}

          {/* UPPER LEVELS */}
          <UpperLevels
            person={selectedNode}
            remainingLevels={upLevels}
            depthFromSelected={1}
            memberMap={memberMap}
            getSiblingsOf={getSiblingsOf}
            showExtended={showExtended}
            selectedId={selectedNode.id}
            highlightedMemberId={highlightedMemberId}
            onSelect={onSelect}
            registerRef={registerRef}
          />

          {/* SELECTED NODE (+ Siblings on left, LowerLevels under Selected, Spouse on right) */}
          <div className="flex items-start justify-center gap-4">
            {showExtended &&
              siblings.map(sib => (
                <TreeNode
                  key={sib.id}
                  person={sib}
                  role={sib.gender === 'male' ? 'Brother' : sib.gender === 'female' ? 'Sister' : 'Sibling'}
                  isSelected={false}
                  isHighlighted={sib.id === highlightedMemberId}
                  onSelect={onSelect}
                  registerRef={registerRef}
                />
              ))}

            <div className="flex flex-col items-center">
              <TreeNode
                person={selectedNode}
                role="Selected"
                isSelected={true}
                isHighlighted={selectedNode.id === highlightedMemberId}
                onSelect={onSelect}
                registerRef={registerRef}
              />
              <LowerLevels
                person={selectedNode}
                remainingLevels={downLevels}
                depth={1}
                getChildrenOf={getChildrenOf}
                highlightedMemberId={highlightedMemberId}
                onSelect={onSelect}
                registerRef={registerRef}
              />
            </div>

            {spouse && (
              <TreeNode
                person={spouse}
                role="Spouse"
                isSelected={false}
                isHighlighted={spouse.id === highlightedMemberId}
                onSelect={onSelect}
                registerRef={registerRef}
              />
            )}
          </div>
        </div>
      </div>

      {/* Bottom ">" (Down) button to load an extra lower generation */}
      {hasMoreDown && (
        <div className="shrink-0 flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setDownLevels(v => v + 1)}
            className="inline-flex items-center justify-center w-9 h-7 rounded-full bg-gray-100 hover:bg-blue-50 text-gray-600 hover:text-blue-600 border border-gray-200 transition text-sm font-bold"
            title="Show more lower levels"
            aria-label="Show more lower levels"
          >
            <span className="rotate-90 inline-block leading-none">&gt;</span>
          </button>
        </div>
      )}
    </div>
    </TreeDragContext.Provider>
  );
};

function UpperLevels({
  person,
  remainingLevels,
  depthFromSelected = 1,
  memberMap,
  getSiblingsOf,
  showExtended,
  selectedId,
  highlightedMemberId,
  onSelect,
  registerRef,
  visited = new Set()
}: {
  person: Member;
  remainingLevels: number;
  depthFromSelected?: number;
  memberMap: Map<string, Member>;
  getSiblingsOf: (m: Member) => Member[];
  showExtended: boolean;
  selectedId: string;
  highlightedMemberId?: string | null;
  onSelect: (m: Member) => void;
  registerRef?: (id: string, el: HTMLButtonElement | null) => void;
  visited?: Set<string>;
}) {
  if (remainingLevels <= 0) return null;

  const father =
    person.fatherId && !visited.has(person.fatherId)
      ? memberMap.get(person.fatherId)
      : undefined;
  const mother =
    person.motherId && !visited.has(person.motherId)
      ? memberMap.get(person.motherId)
      : undefined;

  if (!father && !mother) return null;

  const nextVisited = new Set(visited);
  if (father) nextVisited.add(father.id);
  if (mother) nextVisited.add(mother.id);

  const fatherSiblings = showExtended && depthFromSelected === 1 && father ? getSiblingsOf(father) : [];
  const motherSiblings = showExtended && depthFromSelected === 1 && mother ? getSiblingsOf(mother) : [];

  return (
    <div className="flex flex-col items-center mb-10">
      <div className="flex items-end justify-center gap-6">
        {father && (
          <div className="flex flex-col items-center">
            <UpperLevels
              person={father}
              remainingLevels={remainingLevels - 1}
              depthFromSelected={depthFromSelected + 1}
              memberMap={memberMap}
              getSiblingsOf={getSiblingsOf}
              showExtended={showExtended}
              selectedId={selectedId}
              highlightedMemberId={highlightedMemberId}
              onSelect={onSelect}
              registerRef={registerRef}
              visited={nextVisited}
            />
            <div className="flex items-center gap-4">
              {fatherSiblings.map(u => (
                <TreeNode
                  key={u.id}
                  person={u}
                  role={u.gender === 'male' ? 'Uncle' : u.gender === 'female' ? 'Aunt' : 'Uncle/Aunt'}
                  isSelected={u.id === selectedId}
                  isHighlighted={u.id === highlightedMemberId}
                  onSelect={onSelect}
                  registerRef={registerRef}
                />
              ))}
              <TreeNode
                person={father}
                role="Father"
                isSelected={father.id === selectedId}
                isHighlighted={father.id === highlightedMemberId}
                onSelect={onSelect}
                registerRef={registerRef}
              />
            </div>
          </div>
        )}

        {mother && (
          <div className="flex flex-col items-center">
            <UpperLevels
              person={mother}
              remainingLevels={remainingLevels - 1}
              depthFromSelected={depthFromSelected + 1}
              memberMap={memberMap}
              getSiblingsOf={getSiblingsOf}
              showExtended={showExtended}
              selectedId={selectedId}
              highlightedMemberId={highlightedMemberId}
              onSelect={onSelect}
              registerRef={registerRef}
              visited={nextVisited}
            />
            <div className="flex items-center gap-4">
              <TreeNode
                person={mother}
                role="Mother"
                isSelected={mother.id === selectedId}
                isHighlighted={mother.id === highlightedMemberId}
                onSelect={onSelect}
                registerRef={registerRef}
              />
              {motherSiblings.map(u => (
                <TreeNode
                  key={u.id}
                  person={u}
                  role={u.gender === 'male' ? 'Uncle' : u.gender === 'female' ? 'Aunt' : 'Uncle/Aunt'}
                  isSelected={u.id === selectedId}
                  isHighlighted={u.id === highlightedMemberId}
                  onSelect={onSelect}
                  registerRef={registerRef}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function LowerLevels({
  person,
  remainingLevels,
  depth,
  getChildrenOf,
  highlightedMemberId,
  onSelect,
  registerRef,
  visited = new Set()
}: {
  person: Member;
  remainingLevels: number;
  depth: number;
  getChildrenOf: (id: string) => Member[];
  highlightedMemberId?: string | null;
  onSelect: (m: Member) => void;
  registerRef?: (id: string, el: HTMLButtonElement | null) => void;
  visited?: Set<string>;
}) {
  if (remainingLevels <= 0) return null;

  const children = getChildrenOf(person.id).filter(c => !visited.has(c.id));
  if (children.length === 0) return null;

  const nextVisited = new Set(visited);
  children.forEach(c => nextVisited.add(c.id));

  const getRole = (c: Member) => {
    if (depth === 1) return c.gender === 'female' ? 'Daughter' : c.gender === 'male' ? 'Son' : 'Child';
    if (depth === 2) return c.gender === 'female' ? 'Granddaughter' : c.gender === 'male' ? 'Grandson' : 'Grandchild';
    return 'Descendant';
  };

  return (
    <div className="flex items-start justify-center gap-4 mt-10">
      {children.map(child => (
        <div key={child.id} className="flex flex-col items-center">
          <TreeNode
            person={child}
            role={getRole(child)}
            isSelected={false}
            isHighlighted={child.id === highlightedMemberId}
            onSelect={onSelect}
            registerRef={registerRef}
          />
          <LowerLevels
            person={child}
            remainingLevels={remainingLevels - 1}
            depth={depth + 1}
            getChildrenOf={getChildrenOf}
            highlightedMemberId={highlightedMemberId}
            onSelect={onSelect}
            registerRef={registerRef}
            visited={nextVisited}
          />
        </div>
      ))}
    </div>
  );
}

function TreeNode({
  person,
  role,
  isSelected,
  isHighlighted,
  onSelect,
  registerRef
}: {
  person: Member;
  role: string;
  isSelected: boolean;
  isHighlighted?: boolean;
  onSelect: (m: Member) => void;
  registerRef?: (id: string, el: HTMLButtonElement | null) => void;
}) {
  const drag = useContext(TreeDragContext);
  const offset = drag ? drag.getOffset(person.id) : { dx: 0, dy: 0 };
  const size = drag ? drag.getSize(person.id) : {};
  const isMale = person.gender === 'male';
  const isFemale = person.gender === 'female';
  const badgeColor = isMale
    ? 'bg-blue-100 text-blue-800 border-blue-200'
    : isFemale
    ? 'bg-rose-100 text-rose-800 border-rose-200'
    : 'bg-gray-100 text-gray-700 border-gray-200';

  return (
    <button
      ref={el => registerRef?.(person.id, el)}
      onPointerDown={e => drag?.onPointerDownNode(person.id, e)}
      onClick={() => {
        if (drag?.consumeSuppressClick()) return;
        onSelect(person);
      }}
      style={{
        ...(offset.dx !== 0 || offset.dy !== 0
          ? { transform: `translate(${offset.dx}px, ${offset.dy}px)` }
          : {}),
        ...(size.w ? { width: size.w, minWidth: size.w, maxWidth: size.w } : {}),
        ...(size.h ? { height: size.h, minHeight: size.h } : {})
      }}
      className={`group relative z-10 flex items-center space-x-2.5 px-3 py-2 rounded-xl border text-left w-full ${
        size.w ? '' : 'md:w-auto md:min-w-[150px] md:max-w-[195px]'
      } select-none touch-none ${
        drag ? 'cursor-grab active:cursor-grabbing' : ''
      } ${
        isSelected
          ? 'bg-blue-600 text-white border-blue-600 shadow-md ring-2 ring-blue-200'
          : isHighlighted
          ? 'bg-amber-50 text-gray-900 border-amber-400 ring-2 ring-amber-200 shadow-sm'
          : 'bg-white border-gray-200 text-gray-800 hover:border-blue-300 hover:bg-blue-50 shadow-xs'
      }`}
    >
      <div
        className={`w-7 h-7 rounded-full border flex items-center justify-center text-[11px] font-bold shrink-0 ${
          isSelected ? 'bg-white/20 text-white border-white/30' : badgeColor
        }`}
      >
        {person.isRedacted ? (
          <Lock className="w-3.5 h-3.5" />
        ) : (
          <>
            {person.firstName[0]}{person.lastName?.[0] || ''}
          </>
        )}
      </div>
      <div className="min-w-0">
        <div
          className={`text-[10px] font-semibold uppercase tracking-wide ${
            isSelected ? 'text-blue-100' : 'text-gray-400'
          }`}
        >
          {role}
        </div>
        <div className={`text-xs font-semibold truncate ${person.isRedacted && !isSelected ? 'text-gray-500 italic' : ''}`}>
          {person.isRedacted ? 'Locked' : `${person.firstName} ${person.lastName}`}
        </div>
        {!person.isRedacted && person.details && (
          <div className={`text-[10px] truncate ${isSelected ? 'text-blue-100' : 'text-gray-400'}`}>
            {person.details}
          </div>
        )}
      </div>
      {drag && (
        <>
          <div
            onPointerDown={e => drag.onPointerDownResize(person.id, 'right', e)}
            onClick={e => e.stopPropagation()}
            className="absolute top-1.5 bottom-2.5 right-0 w-1.5 cursor-ew-resize rounded-r"
            title="Drag right edge to resize width"
          />
          <div
            onPointerDown={e => drag.onPointerDownResize(person.id, 'bottom', e)}
            onClick={e => e.stopPropagation()}
            className="absolute left-1.5 right-2.5 bottom-0 h-1.5 cursor-ns-resize rounded-b"
            title="Drag bottom edge to resize height"
          />
          <div
            onPointerDown={e => drag.onPointerDownResize(person.id, 'corner', e)}
            onClick={e => e.stopPropagation()}
            className={`absolute bottom-0.5 right-0.5 w-3 h-3 cursor-nwse-resize opacity-40 group-hover:opacity-100 transition flex items-end justify-end p-0.5 ${
              isSelected ? 'text-white' : 'text-gray-400'
            }`}
            title="Drag corner to resize"
          >
            <span className="block w-1.5 h-1.5 border-r-2 border-b-2 border-current rounded-br-[1px]" />
          </div>
        </>
      )}
    </button>
  );
}

function MobileVerticalTree({
  selectedNode,
  spouse,
  upLevels,
  downLevels,
  memberMap,
  getChildrenOf,
  getSiblingsOf,
  showExtended,
  highlightedMemberId,
  onSelect
}: {
  selectedNode: Member;
  spouse?: Member;
  upLevels: number;
  downLevels: number;
  memberMap: Map<string, Member>;
  getChildrenOf: (id: string) => Member[];
  getSiblingsOf: (m: Member) => Member[];
  showExtended: boolean;
  highlightedMemberId?: string | null;
  onSelect: (m: Member) => void;
}) {
  const upperTiers: Array<{ label: string; items: Array<{ member: Member; role: string }> }> = [];
  const visitedUp = new Set<string>([selectedNode.id]);
  let currentUp: Member[] = [selectedNode];

  for (let lvl = 1; lvl <= upLevels; lvl++) {
    const items: Array<{ member: Member; role: string }> = [];
    const nextQ: Member[] = [];
    for (const p of currentUp) {
      if (p.fatherId && !visitedUp.has(p.fatherId)) {
        const f = memberMap.get(p.fatherId);
        if (f) {
          visitedUp.add(f.id);
          nextQ.push(f);
          items.push({ member: f, role: lvl === 1 ? 'Father' : lvl === 2 ? 'Grandfather' : 'Ancestor' });
          if (showExtended && lvl === 1) {
            for (const u of getSiblingsOf(f)) {
              if (!visitedUp.has(u.id)) {
                visitedUp.add(u.id);
                items.push({
                  member: u,
                  role: u.gender === 'male' ? 'Uncle' : u.gender === 'female' ? 'Aunt' : 'Uncle/Aunt'
                });
              }
            }
          }
        }
      }
      if (p.motherId && !visitedUp.has(p.motherId)) {
        const m = memberMap.get(p.motherId);
        if (m) {
          visitedUp.add(m.id);
          nextQ.push(m);
          items.push({ member: m, role: lvl === 1 ? 'Mother' : lvl === 2 ? 'Grandmother' : 'Ancestor' });
          if (showExtended && lvl === 1) {
            for (const u of getSiblingsOf(m)) {
              if (!visitedUp.has(u.id)) {
                visitedUp.add(u.id);
                items.push({
                  member: u,
                  role: u.gender === 'male' ? 'Uncle' : u.gender === 'female' ? 'Aunt' : 'Uncle/Aunt'
                });
              }
            }
          }
        }
      }
    }
    if (items.length === 0) break;
    upperTiers.unshift({
      label: lvl === 1 ? 'Parents' : lvl === 2 ? 'Grandparents' : `Generation +${lvl}`,
      items
    });
    currentUp = nextQ;
  }

  const lowerTiers: Array<{ label: string; items: Array<{ member: Member; role: string }> }> = [];
  const visitedDown = new Set<string>([selectedNode.id]);
  let currentDown: Member[] = [selectedNode];

  for (let lvl = 1; lvl <= downLevels; lvl++) {
    const items: Array<{ member: Member; role: string }> = [];
    const nextQ: Member[] = [];
    for (const p of currentDown) {
      for (const c of getChildrenOf(p.id)) {
        if (!visitedDown.has(c.id)) {
          visitedDown.add(c.id);
          nextQ.push(c);
          const role =
            lvl === 1
              ? c.gender === 'female' ? 'Daughter' : c.gender === 'male' ? 'Son' : 'Child'
              : lvl === 2
              ? c.gender === 'female' ? 'Granddaughter' : c.gender === 'male' ? 'Grandson' : 'Grandchild'
              : 'Descendant';
          items.push({ member: c, role });
        }
      }
    }
    if (items.length === 0) break;
    lowerTiers.push({
      label: lvl === 1 ? 'Children' : lvl === 2 ? 'Grandchildren' : `Generation -${lvl}`,
      items
    });
    currentDown = nextQ;
  }

  return (
    <div className="bg-gray-50/60 border border-gray-100 rounded-xl p-3 space-y-2">
      {upperTiers.map(tier => (
        <div key={tier.label} className="flex flex-col items-center">
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">
            {tier.label}
          </span>
          <div className="grid grid-cols-2 gap-2 w-full">
            {tier.items.map(item => (
              <TreeNode
                key={item.member.id}
                person={item.member}
                role={item.role}
                isSelected={item.member.id === selectedNode.id}
                isHighlighted={item.member.id === highlightedMemberId}
                onSelect={onSelect}
              />
            ))}
          </div>
          <div className="flex flex-col items-center my-1">
            <div className="w-0.5 h-3 bg-gray-300" />
            <ChevronDown className="w-3 h-3 text-gray-400 -mt-1" />
          </div>
        </div>
      ))}

      <div className="grid grid-cols-2 gap-2 w-full">
        <div className={spouse || (showExtended && getSiblingsOf(selectedNode).length > 0) ? '' : 'col-span-2 flex justify-center'}>
          <TreeNode
            person={selectedNode}
            role="Selected"
            isSelected={true}
            isHighlighted={selectedNode.id === highlightedMemberId}
            onSelect={onSelect}
          />
        </div>
        {spouse && (
          <TreeNode
            person={spouse}
            role="Spouse"
            isSelected={false}
            isHighlighted={spouse.id === highlightedMemberId}
            onSelect={onSelect}
          />
        )}
        {showExtended &&
          getSiblingsOf(selectedNode).map(sib => (
            <TreeNode
              key={sib.id}
              person={sib}
              role={sib.gender === 'male' ? 'Brother' : sib.gender === 'female' ? 'Sister' : 'Sibling'}
              isSelected={false}
              isHighlighted={sib.id === highlightedMemberId}
              onSelect={onSelect}
            />
          ))}
      </div>

      {lowerTiers.map(tier => (
        <div key={tier.label} className="flex flex-col items-center">
          <div className="flex flex-col items-center my-1">
            <div className="w-0.5 h-3 bg-gray-300" />
            <ChevronDown className="w-3 h-3 text-gray-400 -mt-1" />
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">
            {tier.label}
          </span>
          <div className="grid grid-cols-2 gap-2 w-full">
            {tier.items.map(item => (
              <TreeNode
                key={item.member.id}
                person={item.member}
                role={item.role}
                isSelected={item.member.id === selectedNode.id}
                isHighlighted={item.member.id === highlightedMemberId}
                onSelect={onSelect}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function PedigreeEmpty({ onOpenAddModal }: { onOpenAddModal: () => void }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-12 text-center">
      <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
        <TreePine className="w-8 h-8" />
      </div>
      <h3 className="text-lg font-bold text-gray-900 mb-2">Start your family tree</h3>
      <p className="text-sm text-gray-500 mb-6 max-w-xs mx-auto">
        Add your parents, grandparents, or other family members to build your family history.
      </p>
      <button
        onClick={onOpenAddModal}
        className="inline-flex items-center space-x-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl transition"
      >
        <span>Add First Family Member</span>
      </button>
    </div>
  );
}
