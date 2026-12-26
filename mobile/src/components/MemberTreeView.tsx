import React, { useState, useMemo, useRef, useEffect, useCallback, useContext } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, PanResponder } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Member } from '../types';

const MobileDragContext = React.createContext<{
  getOffset: (id: string) => { dx: number; dy: number };
  setOffset: (id: string, dx: number, dy: number) => void;
  getSize: (id: string) => { w?: number; h?: number };
  setSize: (id: string, w: number, h: number) => void;
  onDoubleSelect?: (member: Member) => void;
} | null>(null);

interface MemberTreeViewProps {
  members: Member[];
  selectedMember: Member;
  onSelect: (member: Member) => void;
  onDoubleSelect?: (member: Member) => void;
  showFullTree?: boolean;
}

interface BoxRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  cx: number;
  cy: number;
}

interface LineSegment {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

export const MemberTreeView: React.FC<MemberTreeViewProps> = ({
  members,
  selectedMember,
  onSelect,
  onDoubleSelect,
  showFullTree = false
}) => {
  const [upLevels, setUpLevels] = useState(showFullTree ? 10 : 2);
  const [downLevels, setDownLevels] = useState(showFullTree ? 10 : 2);
  const [showExtended, setShowExtended] = useState(showFullTree);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    setUpLevels(showFullTree ? 10 : 2);
    setDownLevels(showFullTree ? 10 : 2);
    setShowExtended(showFullTree);
  }, [showFullTree]);
  const [nodeOffsets, setNodeOffsets] = useState<Record<string, { dx: number; dy: number }>>({});
  const [nodeSizes, setNodeSizes] = useState<Record<string, { w: number; h: number }>>({});
  const offsetsRef = useRef<Record<string, { dx: number; dy: number }>>({});
  const sizesRef = useRef<Record<string, { w: number; h: number }>>({});
  offsetsRef.current = nodeOffsets;
  sizesRef.current = nodeSizes;

  useEffect(() => {
    setNodeOffsets({});
    setNodeSizes({});
  }, [selectedMember.id]);

  const treeRootRef = useRef<React.ComponentRef<typeof View>>(null);
  const nodeRefs = useRef<Map<string, React.ComponentRef<typeof View>>>(new Map());
  const [segments, setSegments] = useState<LineSegment[]>([]);

  const registerRef = useCallback((id: string, el: React.ComponentRef<typeof View> | null) => {
    if (el) nodeRefs.current.set(id, el);
    else nodeRefs.current.delete(id);
  }, []);

  const memberMap = useMemo(() => new Map(members.map(m => [m.id, m])), [members]);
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

  const father = selectedMember.fatherId ? memberMap.get(selectedMember.fatherId) : undefined;
  const mother = selectedMember.motherId ? memberMap.get(selectedMember.motherId) : undefined;
  const spouse = selectedMember.spouseId ? memberMap.get(selectedMember.spouseId) : undefined;
  const children = getChildrenOf(selectedMember.id);
  const siblings = getSiblingsOf(selectedMember);
  const unclesAuntsCount =
    (father ? getSiblingsOf(father).length : 0) +
    (mother ? getSiblingsOf(mother).length : 0);

  const hasParents = Boolean(father || mother);
  const hasChildren = children.length > 0;
  const hasAny =
    hasParents ||
    Boolean(spouse) ||
    hasChildren ||
    (showExtended && (siblings.length > 0 || unclesAuntsCount > 0));

  const recomputeLines = useCallback(() => {
    const rootNode = treeRootRef.current;
    if (!rootNode) return;

    const entries = Array.from(nodeRefs.current.entries());
    if (entries.length === 0) {
      setSegments([]);
      return;
    }

    const rects = new Map<string, BoxRect>();
    let pending = entries.length;

    const finalize = () => {
      const nextSegs: LineSegment[] = [];
      const LINE_COLOR = '#cbd5e1';

      const parentGroups = new Map<string, { f?: BoxRect; m?: BoxRect; children: BoxRect[] }>();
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
        const parentJoinY =
          maxParentBottom + Math.min(10, Math.max(5, (minChildTop - maxParentBottom) * 0.35));
        const busY = (parentJoinY + minChildTop) / 2;

        if (f) {
          nextSegs.push({
            x: f.cx - 1,
            y: f.bottom,
            w: 2,
            h: Math.max(1, parentJoinY - f.bottom),
            color: LINE_COLOR
          });
        }
        if (m) {
          nextSegs.push({
            x: m.cx - 1,
            y: m.bottom,
            w: 2,
            h: Math.max(1, parentJoinY - m.bottom),
            color: LINE_COLOR
          });
        }
        if (f && m) {
          const minX = Math.min(f.cx, m.cx);
          const maxX = Math.max(f.cx, m.cx);
          nextSegs.push({ x: minX, y: parentJoinY - 1, w: maxX - minX, h: 2, color: LINE_COLOR });
        }

        const originX = f && m ? (f.cx + m.cx) / 2 : f ? f.cx : m!.cx;
        nextSegs.push({
          x: originX - 1,
          y: parentJoinY,
          w: 2,
          h: Math.max(1, busY - parentJoinY),
          color: LINE_COLOR
        });

        childBoxes.forEach(cBox => {
          const minX = Math.min(originX, cBox.cx);
          const maxX = Math.max(originX, cBox.cx);
          if (maxX - minX > 0.5) {
            nextSegs.push({ x: minX, y: busY - 1, w: maxX - minX, h: 2, color: LINE_COLOR });
          }
          nextSegs.push({
            x: cBox.cx - 1,
            y: busY,
            w: 2,
            h: Math.max(1, cBox.top - busY),
            color: LINE_COLOR
          });
        });
      });

      if (spouse && rects.has(selectedMember.id) && rects.has(spouse.id)) {
        const sBox = rects.get(selectedMember.id)!;
        const spBox = rects.get(spouse.id)!;
        const leftBox = sBox.cx < spBox.cx ? sBox : spBox;
        const rightBox = sBox.cx < spBox.cx ? spBox : sBox;
        nextSegs.push({
          x: leftBox.right,
          y: leftBox.cy - 1,
          w: Math.max(1, rightBox.left - leftBox.right),
          h: 2,
          color: '#fda4af'
        });
      }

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
            nextSegs.push({
              x: leftBox.right,
              y: leftBox.cy - 1,
              w: Math.max(1, rightBox.left - leftBox.right),
              h: 2,
              color: LINE_COLOR
            });
          }
        };
        connectUnparentedSiblings(father, father ? getSiblingsOf(father) : []);
        connectUnparentedSiblings(mother, mother ? getSiblingsOf(mother) : []);
        connectUnparentedSiblings(selectedMember, siblings);
      }

      setSegments(nextSegs);
    };

    entries.forEach(([id, ref]) => {
      try {
        (ref as any).measureLayout(
          rootNode,
          (x: number, y: number, width: number, height: number) => {
            if (width > 0 || height > 0) {
              const off = offsetsRef.current[id] || { dx: 0, dy: 0 };
              const left = x + off.dx;
              const top = y + off.dy;
              rects.set(id, {
                left,
                right: left + width,
                top,
                bottom: top + height,
                cx: left + width / 2,
                cy: top + height / 2
              });
            }
            pending -= 1;
            if (pending === 0) finalize();
          },
          () => {
            pending -= 1;
            if (pending === 0) finalize();
          }
        );
      } catch {
        pending -= 1;
        if (pending === 0) finalize();
      }
    });
  }, [memberMap, selectedMember.id, upLevels, downLevels, showExtended, spouse?.id]);

  useEffect(() => {
    const id = requestAnimationFrame(() => recomputeLines());
    return () => cancelAnimationFrame(id);
  }, [recomputeLines, nodeOffsets, nodeSizes, zoom]);

  const dragCtxValue = useMemo(
    () => ({
      getOffset: (id: string) => offsetsRef.current[id] || { dx: 0, dy: 0 },
      setOffset: (id: string, dx: number, dy: number) => {
        setNodeOffsets(prev => ({ ...prev, [id]: { dx, dy } }));
      },
      getSize: (id: string) => sizesRef.current[id] || {},
      setSize: (id: string, w: number, h: number) => {
        setNodeSizes(prev => ({ ...prev, [id]: { w, h } }));
      },
      onDoubleSelect
    }),
    [onDoubleSelect]
  );
  const hasOffsets = Object.keys(nodeOffsets).length > 0 || Object.keys(nodeSizes).length > 0;

  const hasMoreUp = useMemo(() => {
    const visited = new Set<string>([selectedMember.id]);
    let frontier: Member[] = [selectedMember];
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
  }, [memberMap, selectedMember, upLevels]);

  const hasMoreDown = useMemo(() => {
    const visited = new Set<string>([selectedMember.id]);
    let frontier: Member[] = [selectedMember];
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
  }, [members, selectedMember, downLevels]);

  if (!hasAny) {
    return (
      <View style={styles.emptyBox}>
        <Text style={styles.emptyText}>
          No parents, spouse, or children linked to{' '}
          {selectedMember.isRedacted ? 'this member' : selectedMember.firstName} yet.
        </Text>
      </View>
    );
  }

  return (
    <MobileDragContext.Provider value={dragCtxValue}>
    <View style={styles.wrapper}>
      <View style={styles.topControls}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <TouchableOpacity
            onPress={() => setShowExtended(v => !v)}
            style={[styles.extBtn, showExtended && styles.extBtnActive]}
            activeOpacity={0.7}
          >
            <Ionicons
              name="people-outline"
              size={13}
              color={showExtended ? '#1d4ed8' : '#475569'}
            />
            <Text style={[styles.extBtnText, showExtended && styles.extBtnTextActive]}>
              {showExtended ? 'Siblings & Uncles/Aunts: ON' : 'Siblings & Uncles/Aunts'}
            </Text>
          </TouchableOpacity>

          {hasOffsets && (
            <TouchableOpacity
              onPress={() => {
                setNodeOffsets({});
                setNodeSizes({});
              }}
              style={styles.resetBtn}
              activeOpacity={0.7}
            >
              <Ionicons name="refresh-outline" size={12} color="#b45309" />
              <Text style={styles.resetBtnText}>Reset</Text>
            </TouchableOpacity>
          )}

          <View style={styles.zoomGroup}>
            <TouchableOpacity
              onPress={() => setZoom(z => Math.max(0.6, +(z - 0.15).toFixed(2)))}
              style={styles.zoomBtn}
              activeOpacity={0.7}
            >
              <Ionicons name="remove" size={13} color="#334155" />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setZoom(1)} activeOpacity={0.7}>
              <Text style={styles.zoomText}>{Math.round(zoom * 100)}%</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setZoom(z => Math.min(1.5, +(z + 0.15).toFixed(2)))}
              style={styles.zoomBtn}
              activeOpacity={0.7}
            >
              <Ionicons name="add" size={13} color="#334155" />
            </TouchableOpacity>
          </View>
        </View>

        {hasMoreUp && (
          <TouchableOpacity
            onPress={() => setUpLevels(v => v + 1)}
            style={styles.arrowBtn}
            activeOpacity={0.7}
          >
            <Text style={[styles.arrowText, { transform: [{ rotate: '-90deg' }] }]}>&gt;</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        style={styles.treeSurface}
        contentContainerStyle={styles.treeSurfaceContent}
        showsVerticalScrollIndicator={false}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalContent}
        >
          <View
            ref={treeRootRef}
            onLayout={() => recomputeLines()}
            style={[styles.treeRoot, { transform: [{ scale: zoom }] }]}
          >
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              {segments.map((seg, i) => (
                <View
                  key={i}
                  style={{
                    position: 'absolute',
                    left: seg.x,
                    top: seg.y,
                    width: seg.w,
                    height: seg.h,
                    backgroundColor: seg.color
                  }}
                />
              ))}
            </View>

            <UpperLevels
              person={selectedMember}
              remainingLevels={upLevels}
              depthFromSelected={1}
              memberMap={memberMap}
              getSiblingsOf={getSiblingsOf}
              showExtended={showExtended}
              selectedId={selectedMember.id}
              onSelect={onSelect}
              registerRef={registerRef}
            />

            {/* Selected Member (+ Siblings on left, LowerLevels under Selected, Spouse on right) */}
            <View style={styles.rowStartGap}>
              {showExtended &&
                siblings.map(sib => (
                  <NodeCard
                    key={sib.id}
                    person={sib}
                    role={sib.gender === 'male' ? 'Brother' : sib.gender === 'female' ? 'Sister' : 'Sibling'}
                    selectedId={selectedMember.id}
                    onSelect={onSelect}
                    registerRef={registerRef}
                  />
                ))}

              <View style={styles.colCenter}>
                <NodeCard
                  person={selectedMember}
                  role="Selected"
                  selectedId={selectedMember.id}
                  onSelect={onSelect}
                  registerRef={registerRef}
                />
                <LowerLevels
                  person={selectedMember}
                  remainingLevels={downLevels}
                  depth={1}
                  getChildrenOf={getChildrenOf}
                  selectedId={selectedMember.id}
                  onSelect={onSelect}
                  registerRef={registerRef}
                />
              </View>

              {spouse && (
                <NodeCard
                  person={spouse}
                  role="Spouse"
                  selectedId={selectedMember.id}
                  onSelect={onSelect}
                  registerRef={registerRef}
                />
              )}
            </View>
          </View>
        </ScrollView>
      </ScrollView>

      {hasMoreDown && (
        <TouchableOpacity
          onPress={() => setDownLevels(v => v + 1)}
          style={styles.arrowBtn}
          activeOpacity={0.7}
        >
          <Text style={[styles.arrowText, { transform: [{ rotate: '90deg' }] }]}>&gt;</Text>
        </TouchableOpacity>
      )}
    </View>
    </MobileDragContext.Provider>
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
  onSelect: (m: Member) => void;
  registerRef: (id: string, el: React.ComponentRef<typeof View> | null) => void;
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
    <View style={[styles.colCenter, { marginBottom: 28 }]}>
      <View style={styles.rowEndGap}>
        {father && (
          <View style={styles.colCenter}>
            <UpperLevels
              person={father}
              remainingLevels={remainingLevels - 1}
              depthFromSelected={depthFromSelected + 1}
              memberMap={memberMap}
              getSiblingsOf={getSiblingsOf}
              showExtended={showExtended}
              selectedId={selectedId}
              onSelect={onSelect}
              registerRef={registerRef}
              visited={nextVisited}
            />
            <View style={styles.rowCenterGap}>
              {fatherSiblings.map(u => (
                <NodeCard
                  key={u.id}
                  person={u}
                  role={u.gender === 'male' ? 'Uncle' : u.gender === 'female' ? 'Aunt' : 'Uncle/Aunt'}
                  selectedId={selectedId}
                  onSelect={onSelect}
                  registerRef={registerRef}
                />
              ))}
              <NodeCard
                person={father}
                role="Father"
                selectedId={selectedId}
                onSelect={onSelect}
                registerRef={registerRef}
              />
            </View>
          </View>
        )}

        {mother && (
          <View style={styles.colCenter}>
            <UpperLevels
              person={mother}
              remainingLevels={remainingLevels - 1}
              depthFromSelected={depthFromSelected + 1}
              memberMap={memberMap}
              getSiblingsOf={getSiblingsOf}
              showExtended={showExtended}
              selectedId={selectedId}
              onSelect={onSelect}
              registerRef={registerRef}
              visited={nextVisited}
            />
            <View style={styles.rowCenterGap}>
              <NodeCard
                person={mother}
                role="Mother"
                selectedId={selectedId}
                onSelect={onSelect}
                registerRef={registerRef}
              />
              {motherSiblings.map(u => (
                <NodeCard
                  key={u.id}
                  person={u}
                  role={u.gender === 'male' ? 'Uncle' : u.gender === 'female' ? 'Aunt' : 'Uncle/Aunt'}
                  selectedId={selectedId}
                  onSelect={onSelect}
                  registerRef={registerRef}
                />
              ))}
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

function LowerLevels({
  person,
  remainingLevels,
  depth,
  getChildrenOf,
  selectedId,
  onSelect,
  registerRef,
  visited = new Set()
}: {
  person: Member;
  remainingLevels: number;
  depth: number;
  getChildrenOf: (id: string) => Member[];
  selectedId: string;
  onSelect: (m: Member) => void;
  registerRef: (id: string, el: React.ComponentRef<typeof View> | null) => void;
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
    <View style={[styles.rowStartGap, { marginTop: 28 }]}>
      {children.map(child => (
        <View key={child.id} style={styles.colCenter}>
          <NodeCard
            person={child}
            role={getRole(child)}
            selectedId={selectedId}
            onSelect={onSelect}
            registerRef={registerRef}
          />
          <LowerLevels
            person={child}
            remainingLevels={remainingLevels - 1}
            depth={depth + 1}
            getChildrenOf={getChildrenOf}
            selectedId={selectedId}
            onSelect={onSelect}
            registerRef={registerRef}
            visited={nextVisited}
          />
        </View>
      ))}
    </View>
  );
}

function NodeCard({
  person,
  role,
  selectedId,
  onSelect,
  registerRef
}: {
  person: Member;
  role: string;
  selectedId: string;
  onSelect: (m: Member) => void;
  registerRef: (id: string, el: React.ComponentRef<typeof View> | null) => void;
}) {
  const drag = useContext(MobileDragContext);
  const offset = drag ? drag.getOffset(person.id) : { dx: 0, dy: 0 };
  const size = drag ? drag.getSize(person.id) : {};
  const startOffsetRef = useRef({ dx: 0, dy: 0 });
  const startSizeRef = useRef({ w: 148, h: 56 });
  const measuredSizeRef = useRef({ w: 148, h: 56 });

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          Boolean(drag) && (Math.abs(g.dx) > 5 || Math.abs(g.dy) > 5),
        onPanResponderGrant: () => {
          startOffsetRef.current = drag ? drag.getOffset(person.id) : { dx: 0, dy: 0 };
        },
        onPanResponderMove: (_, g) => {
          drag?.setOffset(
            person.id,
            startOffsetRef.current.dx + g.dx,
            startOffsetRef.current.dy + g.dy
          );
        }
      }),
    [drag, person.id]
  );

  const makeResizeResponder = (edge: 'right' | 'bottom' | 'corner') =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        const cur = drag?.getSize(person.id);
        startSizeRef.current = {
          w: cur?.w ?? measuredSizeRef.current.w,
          h: cur?.h ?? measuredSizeRef.current.h
        };
      },
      onPanResponderMove: (_, g) => {
        const w =
          edge === 'right' || edge === 'corner'
            ? Math.max(110, Math.min(280, Math.round(startSizeRef.current.w + g.dx)))
            : startSizeRef.current.w;
        const h =
          edge === 'bottom' || edge === 'corner'
            ? Math.max(46, Math.min(180, Math.round(startSizeRef.current.h + g.dy)))
            : startSizeRef.current.h;
        drag?.setSize(person.id, w, h);
      }
    });

  const rightResize = useMemo(() => makeResizeResponder('right'), [drag, person.id]);
  const bottomResize = useMemo(() => makeResizeResponder('bottom'), [drag, person.id]);
  const cornerResize = useMemo(() => makeResizeResponder('corner'), [drag, person.id]);

  const isSelected = person.id === selectedId;
  const lastTapRef = useRef(0);
  const initials = `${person.firstName?.[0] || ''}${person.lastName?.[0] || ''}`.toUpperCase();
  const isMale = person.gender === 'male';
  const isFemale = person.gender === 'female';

  const avatarBg = isSelected
    ? 'rgba(255,255,255,0.22)'
    : isMale
    ? '#dbeafe'
    : isFemale
    ? '#ffe4e6'
    : '#f1f5f9';
  const avatarText = isSelected ? '#ffffff' : isMale ? '#1d4ed8' : isFemale ? '#be123c' : '#334155';

  return (
    <View
      ref={el => registerRef(person.id, el)}
      collapsable={false}
      onLayout={e => {
        const { width, height } = e.nativeEvent.layout;
        if (width > 0 && height > 0) {
          measuredSizeRef.current = { w: width, h: height };
        }
      }}
      {...panResponder.panHandlers}
      style={{ transform: [{ translateX: offset.dx }, { translateY: offset.dy }] }}
    >
      <TouchableOpacity
        onPress={() => {
          const now = Date.now();
          if (isSelected && now - lastTapRef.current < 400) {
            lastTapRef.current = 0;
            drag?.onDoubleSelect?.(person);
            return;
          }
          lastTapRef.current = now;
          onSelect(person);
        }}
        style={[
          styles.node,
          isSelected ? styles.nodeSelected : styles.nodeDefault,
          size.w ? { width: size.w } : undefined,
          size.h ? { height: size.h } : undefined
        ]}
        activeOpacity={0.85}
      >
        <View style={[styles.avatar, { backgroundColor: avatarBg }]}>
          {person.isRedacted ? (
            <Ionicons name="lock-closed-outline" size={14} color={avatarText} />
          ) : (
            <Text style={[styles.avatarText, { color: avatarText }]}>{initials}</Text>
          )}
        </View>
        <View style={styles.nodeBody}>
          <Text style={[styles.roleText, isSelected && styles.roleTextSelected]}>{role.toUpperCase()}</Text>
          <Text style={[styles.nameText, isSelected && styles.nameTextSelected]} numberOfLines={1}>
            {person.isRedacted ? 'Locked' : `${person.firstName} ${person.lastName}`}
          </Text>
          {!person.isRedacted && person.details ? (
            <Text style={[styles.yearText, isSelected && styles.roleTextSelected]} numberOfLines={1}>{person.details}</Text>
          ) : null}
        </View>
      </TouchableOpacity>
      <View
        {...rightResize.panHandlers}
        style={{ position: 'absolute', top: 6, bottom: 12, right: 0, width: 10 }}
      />
      <View
        {...bottomResize.panHandlers}
        style={{ position: 'absolute', left: 6, right: 12, bottom: 0, height: 10 }}
      />
      <View
        {...cornerResize.panHandlers}
        style={{
          position: 'absolute',
          right: 2,
          bottom: 2,
          width: 14,
          height: 14,
          alignItems: 'flex-end',
          justifyContent: 'flex-end'
        }}
      >
        <View
          style={{
            width: 7,
            height: 7,
            borderRightWidth: 2,
            borderBottomWidth: 2,
            borderColor: isSelected ? 'rgba(255,255,255,0.75)' : '#94a3b8'
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1 },
  topControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    gap: 8
  },
  extBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1'
  },
  extBtnActive: { backgroundColor: '#eff6ff', borderColor: '#93c5fd' },
  extBtnText: { fontSize: 11, fontWeight: '600', color: '#475569' },
  extBtnTextActive: { color: '#1d4ed8' },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a'
  },
  resetBtnText: { fontSize: 11, fontWeight: '600', color: '#b45309' },
  arrowBtn: {
    alignSelf: 'center',
    width: 36,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 4
  },
  arrowText: { fontSize: 15, fontWeight: '700', color: '#475569', lineHeight: 18 },
  treeSurface: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#f1f5f9'
  },
  treeSurfaceContent: {
    padding: 12,
    flexGrow: 1,
    justifyContent: 'center'
  },
  horizontalContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  treeRoot: { position: 'relative', alignItems: 'center' },
  colCenter: { alignItems: 'center' },
  rowEndGap: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 16 },
  rowStartGap: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: 12 },
  rowCenterGap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  node: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: 148,
    paddingHorizontal: 9,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1
  },
  nodeDefault: { backgroundColor: '#ffffff', borderColor: '#e2e8f0' },
  nodeSelected: { backgroundColor: '#2563eb', borderColor: '#1d4ed8' },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center'
  },
  avatarText: { fontSize: 11, fontWeight: '700' },
  nodeBody: { flex: 1 },
  roleText: { fontSize: 9, fontWeight: '700', color: '#94a3b8' },
  roleTextSelected: { color: '#dbeafe' },
  nameText: { fontSize: 12, fontWeight: '700', color: '#0f172a', marginTop: 1 },
  nameTextSelected: { color: '#ffffff' },
  yearText: { fontSize: 10, color: '#64748b', marginTop: 1 },
  emptyBox: { padding: 16, alignItems: 'center' },
  emptyText: { fontSize: 12.5, color: '#64748b', textAlign: 'center' },
  zoomGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 999,
    paddingHorizontal: 4,
    paddingVertical: 2,
    gap: 4
  },
  zoomBtn: { padding: 3 },
  zoomText: { fontSize: 10.5, fontWeight: '700', color: '#475569', minWidth: 32, textAlign: 'center' }
});
