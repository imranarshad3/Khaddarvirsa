import assert from 'node:assert/strict';
import { reviewRejection, reviewStars, reviewerName, type Review } from './reviews';

const order = (status: string, ids: (number | null)[]) => ({ status, items: ids.map((product_id) => ({ product_id })) });

// Only the buyer of that very piece, and only once it is on its way.
assert.equal(reviewRejection(order('delivered', [7]), 7), null, 'delivered buyer may review');
assert.equal(reviewRejection(order('shipped', [7, 9]), 9), null, 'any piece in the order may be reviewed');
assert.match(String(reviewRejection(order('delivered', [7]), 8)), /could not match/, 'a piece not in the order must be refused');
assert.match(String(reviewRejection(order('pending', [7]), 7)), /dispatched/, 'an unshipped order must be refused');
assert.match(String(reviewRejection(order('confirmed', [7]), 7)), /dispatched/, 'confirmed is not yet dispatched');
assert.match(String(reviewRejection(order('cancelled', [7]), 7)), /dispatched/, 'a cancelled order must be refused');
assert.match(String(reviewRejection(null, 7)), /could not match/, 'an unknown order number must be refused');
assert.match(String(reviewRejection(order('delivered', [null]), 7)), /could not match/, 'a deleted product must not be reviewable');

const rv = (rating: number) => ({ rating }) as Review;
assert.equal(reviewStars([]), null, 'no reviews means no rating at all');
assert.deepEqual(reviewStars([rv(5)]), { n: 1, avg: 5 });
assert.deepEqual(reviewStars([rv(5), rv(4)]), { n: 2, avg: 4.5 });
assert.deepEqual(reviewStars([rv(5), rv(4), rv(4)]), { n: 3, avg: 4.3 }, 'average is rounded to one decimal');

assert.equal(reviewerName('Imran Arshad Khan'), 'Imran', 'only the first name is published');
assert.equal(reviewerName('  '), 'Customer', 'a blank name still reads sensibly');
console.log('reviews ok');
