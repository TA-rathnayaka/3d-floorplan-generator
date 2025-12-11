export const initialFloorplanData = {
  "walls": [
    {
      "id": "w_top",
      "path": [[0, 9.4], [13.8, 9.4]],
      "thickness": 0.3,
      "height": 3.0
    },
    {
      "id": "w_bottom",
      "path": [[0, 0], [13.8, 0]],
      "thickness": 0.3,
      "height": 3.0
    },
    {
      "id": "w_left",
      "path": [[0, 0], [0, 9.4]],
      "thickness": 0.3,
      "height": 3.0
    },
    {
      "id": "w_right",
      "path": [[13.8, 0], [13.8, 9.4]],
      "thickness": 0.3,
      "height": 3.0
    },
    {
      "id": "w_mid_vert_1",
      "path": [[6.5, 0], [6.5, 9.4]],
      "thickness": 0.15,
      "height": 3.0
    },
    {
      "id": "w_mid_vert_2",
      "path": [[9.3, 3.5], [9.3, 9.4]],
      "thickness": 0.15,
      "height": 3.0
    },
    {
      "id": "w_bed1_bed3_sep",
      "path": [[0, 4.7], [6.5, 4.7]],
      "thickness": 0.15,
      "height": 3.0
    },
    {
      "id": "w_bath_hall_sep",
      "path": [[6.5, 6.0], [9.3, 6.0]],
      "thickness": 0.15,
      "height": 3.0
    },
    {
      "id": "w_bed2_ensuite_sep",
      "path": [[9.3, 5.0], [13.8, 5.0]],
      "thickness": 0.15,
      "height": 3.0
    },
    {
      "id": "w_ensuite_void_sep",
      "path": [[9.3, 3.5], [13.8, 3.5]],
      "thickness": 0.15,
      "height": 3.0
    },
    {
      "id": "w_stair_inner",
      "path": [[8.0, 3.0], [8.0, 5.0]],
      "thickness": 0.1,
      "height": 1.0
    }
  ],
  "rooms": [
    {
      "id": "room_bed1",
      "polygon": [[0.3, 4.8], [6.4, 4.8], [6.4, 9.1], [0.3, 9.1]],
      "name": "Bedroom 1"
    },
    {
      "id": "room_bed3",
      "polygon": [[0.3, 0.3], [6.4, 0.3], [6.4, 4.6], [0.3, 4.6]],
      "name": "Bedroom 3"
    },
    {
      "id": "room_bed2",
      "polygon": [[9.4, 5.1], [13.5, 5.1], [13.5, 9.1], [9.4, 9.1]],
      "name": "Bedroom 2"
    },
    {
      "id": "room_bath",
      "polygon": [[6.6, 6.1], [9.2, 6.1], [9.2, 9.1], [6.6, 9.1]],
      "name": "Bathroom"
    },
    {
      "id": "room_ensuite",
      "polygon": [[9.4, 3.6], [13.5, 3.6], [13.5, 4.9], [9.4, 4.9]],
      "name": "Ensuite"
    },
    {
      "id": "room_void",
      "polygon": [[9.4, 0.3], [13.5, 0.3], [13.5, 3.4], [9.4, 3.4]],
      "name": "Void"
    },
    {
      "id": "room_hall",
      "polygon": [[6.6, 0.3], [9.2, 0.3], [9.2, 3.5], [9.2, 6.0], [6.6, 6.0]],
      "name": "Hallway"
    }
  ],
  "openings": [
    {
      "id": "win_bed1",
      "type": "window",
      "host": "w_top",
      "at": 3.5,
      "width": 1.8,
      "height": 1.5,
      "sill": 1.0
    },
    {
      "id": "win_bath",
      "type": "window",
      "host": "w_top",
      "at": 7.9,
      "width": 1.0,
      "height": 1.2,
      "sill": 1.4
    },
    {
      "id": "win_bed2",
      "type": "window",
      "host": "w_top",
      "at": 11.5,
      "width": 1.8,
      "height": 1.5,
      "sill": 1.0
    },
    {
      "id": "win_bed3",
      "type": "window",
      "host": "w_bottom",
      "at": 3.5,
      "width": 1.8,
      "height": 1.5,
      "sill": 1.0
    },
    {
      "id": "win_void",
      "type": "window",
      "host": "w_bottom",
      "at": 11.5,
      "width": 2.8,
      "height": 1.5,
      "sill": 1.0
    },
    {
      "id": "door_bed1",
      "type": "door",
      "host": "w_mid_vert_1",
      "at": 5.2,
      "width": 0.9,
      "height": 2.1
    },
    {
      "id": "door_bed3",
      "type": "door",
      "host": "w_mid_vert_1",
      "at": 4.2,
      "width": 0.9,
      "height": 2.1
    },
    {
      "id": "door_bath",
      "type": "door",
      "host": "w_bath_hall_sep",
      "at": 0.8,
      "width": 0.8,
      "height": 2.1
    },
    {
      "id": "door_bed2",
      "type": "door",
      "host": "w_bed2_ensuite_sep",
      "at": 1.0,
      "width": 0.9,
      "height": 2.1
    },
    {
      "id": "door_ensuite",
      "type": "door",
      "host": "w_bed2_ensuite_sep",
      "at": 2.5,
      "width": 0.8,
      "height": 2.1
    }
  ],
  "furniture": [
    {
      "category": "bed",
      "position": [3.3, 7.0],
      "dimensions": [2.0, 2.2],
      "rotation": 90,
      "height": 0.5
    },
    {
      "category": "wardrobe",
      "position": [3.3, 5.0],
      "dimensions": [2.0, 0.6],
      "rotation": 0,
      "height": 2.0
    },
    {
      "category": "nightstand",
      "position": [3.3, 5.8],
      "dimensions": [0.5, 0.4],
      "rotation": 90,
      "height": 0.55
    },
    {
      "category": "nightstand",
      "position": [3.3, 8.2],
      "dimensions": [0.5, 0.4],
      "rotation": 90,
      "height": 0.55
    },
    {
      "category": "bed",
      "position": [3.3, 2.5],
      "dimensions": [1.6, 2.0],
      "rotation": 90,
      "height": 0.5
    },
    {
      "category": "wardrobe",
      "position": [0.6, 3.5],
      "dimensions": [0.6, 1.5],
      "rotation": 0,
      "height": 2.0
    },
    {
      "category": "nightstand",
      "position": [3.3, 1.4],
      "dimensions": [0.5, 0.4],
      "rotation": 90,
      "height": 0.55
    },
    {
      "category": "bed",
      "position": [11.5, 7.0],
      "dimensions": [1.6, 2.0],
      "rotation": -90,
      "height": 0.5
    },
    {
      "category": "wardrobe",
      "position": [9.7, 7.0],
      "dimensions": [0.6, 1.5],
      "rotation": 0,
      "height": 2.0
    },
    {
      "category": "nightstand",
      "position": [11.5, 8.1],
      "dimensions": [0.5, 0.4],
      "rotation": -90,
      "height": 0.55
    },
    {
      "category": "bathtub",
      "position": [7.9, 8.8],
      "dimensions": [1.7, 0.7],
      "rotation": 0,
      "height": 0.6
    },
    {
      "category": "toilet",
      "position": [9.0, 7.0],
      "dimensions": [0.5, 0.7],
      "rotation": -90,
      "height": 0.8
    },
    {
      "category": "bathroom_sink",
      "position": [6.9, 7.5],
      "dimensions": [0.6, 0.5],
      "rotation": 90,
      "height": 0.85
    },
    {
      "category": "shower",
      "position": [13.0, 4.2],
      "dimensions": [1.0, 1.0],
      "rotation": 0,
      "height": 2.0
    },
    {
      "category": "toilet",
      "position": [10.0, 3.8],
      "dimensions": [0.5, 0.7],
      "rotation": 0,
      "height": 0.8
    },
    {
      "category": "bathroom_sink",
      "position": [13.0, 4.8],
      "dimensions": [0.6, 0.5],
      "rotation": 180,
      "height": 0.85
    }
  ]
}