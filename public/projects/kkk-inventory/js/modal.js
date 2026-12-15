$('#product-save').on('submit', (e) => {
    e.preventDefault();

    spinner(TURN_ON, $('#product-save-btn'));

    var form_data = new FormData($('form#product-save')[0]);
    clean_validation();

    axios.post($('form#product-save').attr('action'), form_data)
        .then((response) => {
            $('#modal-product').modal('toggle');
            $('#product-header').nextUntil('.product-duplicate-this').remove();
            $('#product-save').trigger('reset');
            toast(response.data.toast_type, response.data.toast_message, response.data.toast_title);
            if(KKK.pathname	== '/products') {
                refresh('', response.data.search_url, true);
            }
        })
        .catch((error) => {
            const errors = error.response.data.errors;
            $.each(errors, (k, v) => {
                if(merong(k, ['name', 'description', 'category_id', 'unit_id'])) {
                    var field_split = k.split('.');
                    $("select.on-modal[name^='" + field_split[0] + "']:eq('" + field_split[1] + "'), input.on-modal[name^='" + field_split[0] + "']:eq('" + field_split[1] + "')").parent().addClass('has-error');
                }
            });
        })
        .then(() => {
            spinner(TURN_OFF, '.spinner');
        });
});


$(document).on('click', '#add-product', function(e) {
    e.preventDefault();
    
    clean_validation();

    var clone = $('.product-duplicate-this').clone();
    
    $(clone).removeClass('product-duplicate-this').children().removeClass('has-error').parent().find('#add-product').remove().end()
    .find('.remove-product').removeClass('hide').end()
    .insertBefore('.product-duplicate-this');


    $('.product-duplicate-this').find('input, select').val('');
});


$(document).on('click', '.remove-product', function(e) {
    e.preventDefault();
    $(this).parent().parent().remove();
});