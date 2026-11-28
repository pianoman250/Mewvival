import math
from collections import defaultdict
from config import *
from entities import active, clamp_enemy

def bounds(e):
    w=e['collision']['width']/2; h=e['collision']['height']/2
    return e['x']-w,e['y']-h,e['x']+w,e['y']+h

def build_spatial_hash(enemies,size):
    grid=defaultdict(list)
    for i,e in enumerate(enemies):
        l,t,r,b=bounds(e)
        for x in range(math.floor(l/size),math.floor(r/size)+1):
            for y in range(math.floor(t/size),math.floor(b/size)+1):
                grid[x,y].append(i)
    return grid

def build_center_hash(enemies, size):
    grid = defaultdict(list)
    for i, e in enumerate(enemies):
        grid[math.floor(e['x']/size), math.floor(e['y']/size)].append(i)
    return grid


def center_pairs(grid, reach_x=1, reach_y=1):
    # Visit each unordered cell pair once, including same-cell pairs.
    offsets = [(dx, dy) for dy in range(reach_y+1)
               for dx in range(-reach_x, reach_x+1)
               if dy > 0 or dx > 0]
    for (x, y), indices in grid.items():
        for i, a in enumerate(indices):
            for j in range(i+1, len(indices)):
                yield a, indices[j]
        for dx, dy in offsets:
            other = grid.get((x+dx, y+dy))
            if other:
                for a in indices:
                    for b in other:
                        yield a, b


def resolve(a,b,max_push):
    dx=b['x']-a['x']; dy=b['y']-a['y']
    ox=(a['collision']['width']+b['collision']['width'])/2-abs(dx)
    oy=(a['collision']['height']+b['collision']['height'])/2-abs(dy)
    if ox<=0 or oy<=0: return False
    if ox<=oy:
        push=min(ox/2,max_push)*(1 if dx>=0 else -1)
        a['x']-=push; b['x']+=push
    else:
        push=min(oy/2,max_push)*(1 if dy>=0 else -1)
        a['y']-=push; b['y']+=push
    clamp_enemy(a); clamp_enemy(b)
    return True

def update(s,dt,p):
    with p.measure('Collision Solve'):
        es=[e for e in s.enemies if active(s,e)]
        d=s.debug
        d.update(active=len(es),far=len(s.enemies)-len(es),checks=0,contacts=0,duplicates=0,cells=0,entries=0,density=0)
        push=COLLISION_MAX_PUSH_SPEED*dt/COLLISION_ITERATIONS
    center = s.collision_mode == 'center'
    # Larger future hitboxes require a wider neighborhood.
    reach_x = max(1, math.ceil(max((e['collision']['width'] for e in es), default=0)/s.cell_size))
    reach_y = max(1, math.ceil(max((e['collision']['height'] for e in es), default=0)/s.cell_size))
    for _ in range(COLLISION_ITERATIONS):
        with p.measure('Spatial Hash'):
            grid=(build_center_hash if center else build_spatial_hash)(es,s.cell_size)
            # Last iteration occupancy; pair counts accumulate across both iterations.
            d['cells']=len(grid); d['entries']=sum(map(len,grid.values())); d['density']=max(map(len,grid.values()),default=0)
        with p.measure('Collision Solve'):
            if center:
                for a,b in center_pairs(grid, reach_x, reach_y):
                    # Preserve the original index orientation for exact ties.
                    if a>b: a,b=b,a
                    d['checks']+=1
                    if resolve(es[a],es[b],push): d['contacts']+=1
                continue
            checked=set()
            for indices in grid.values():
                for i in range(len(indices)):
                    for j in range(i+1,len(indices)):
                        a,b=indices[i],indices[j]
                        pair=(min(a,b),max(a,b))
                        if pair in checked:
                            d['duplicates']+=1; continue
                        checked.add(pair); d['checks']+=1
                        if resolve(es[a],es[b],push): d['contacts']+=1
